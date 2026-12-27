// Prueba la app real en un navegador con tamaño de celular y guarda capturas
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { preview } from 'vite';

function wav(name, seconds, bpm, notes) {
  const rate = 22050;
  const data = Buffer.alloc(rate * seconds * 2);
  const beat = (rate * 60) / bpm;
  for (let i = 0; i < rate * seconds; i++) {
    const t = i / rate;
    const kick = Math.sin(2 * Math.PI * 60 * t) * Math.exp(-(i % beat) / 900) * 20000;
    const chord = notes.reduce((sum, f) => sum + Math.sin(2 * Math.PI * f * t) * 1500, 0);
    data.writeInt16LE(Math.round(kick + chord), i * 2);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVEfmt ', 8);
  [16].forEach((v) => header.writeUInt32LE(v, 16));
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  writeFileSync(name, Buffer.concat([header, data]));
  return name;
}

mkdirSync('shots', { recursive: true });
const files = [
  wav('shots/Amanecer.wav', 30, 120, [261.63, 329.63, 392]),
  wav('shots/Medianoche.wav', 30, 124, [220, 261.63, 329.63]),
  wav('shots/Horizonte.wav', 30, 100, [369.99, 466.16, 554.37]),
  wav('shots/Neon.wav', 30, 140, [293.66, 349.23, 440]),
];
const server = await preview({ preview: { port: 4173 } });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto('http://localhost:4173');
await page.locator('input[type=file]').first().setInputFiles(files);
await page.getByText(`${files.length} canciones nuevas`).waitFor({ timeout: 90000 });
const shot = async (name) => {
  await page.waitForTimeout(700);
  await page.screenshot({ path: `shots/${name}.png` });
};
const nav = (name) => page.locator('nav button', { hasText: name }).click();
await shot('1-inicio');
await nav('Biblioteca');
await page.getByRole('button', { name: /^Amanecer/ }).click();
await shot('2-biblioteca');
await page.getByRole('button', { name: 'Abrir reproductor' }).click();
await page.waitForTimeout(1500);
await shot('3-reproduciendo');
await page.getByRole('button', { name: 'Mezclar ahora' }).click();
await page.getByText('Mezclando').first().waitFor({ timeout: 5000 });
await page.getByRole('button', { name: 'Cerrar reproductor' }).click();
await nav('Cola y Audio');
await shot('4-cola');
await page.getByRole('button', { name: 'Auto-Mix' }).first().click();
await page.getByLabel('Duración en barras').waitFor();
await page.getByRole('button', { name: 'Cortes' }).click();
await page.getByRole('button', { name: 'Escuchar mezcla' }).click();
await page.waitForTimeout(3500);
await shot('7-editor');
await page.getByRole('button', { name: 'Guardar' }).click();
await page.getByRole('button', { name: 'Ecualizador' }).click();
await page.getByRole('button', { name: 'Rock' }).click();
await shot('5-ecualizador');
await page.mouse.click(10, 10);
await nav('Inicio');
await page.getByRole('button', { name: 'Personalizar' }).click();
await page.getByPlaceholder('Tu nombre').fill('Eduardo');
await page.getByRole('button', { name: 'Vinilo' }).click();
await page.getByRole('button', { name: 'Barras' }).click();
await shot('8-personalizar');
await page.mouse.click(10, 10);
// Empieza una canción desde cero para que no haya una mezcla en curso
await nav('Biblioteca');
await page.getByRole('button', { name: /^Horizonte/ }).click();
await page.getByRole('button', { name: 'Abrir reproductor' }).click();
await shot('9-vinilo');
await page.getByRole('button', { name: 'DJ', exact: true }).click();
await page.getByRole('button', { name: '4 golpes' }).click();
const at = () => page.getByLabel('Posición').inputValue().then(Number);
const before = await at();
await page.waitForTimeout(5000);
if ((await at()) - before > 3) throw new Error('El loop no repite');
await shot('10-dj');
await page.mouse.click(10, 10);
await page.getByRole('button', { name: 'DJ', exact: true }).click();
for (const pad of ['Bocina', 'Aplausos', 'Scratch', 'Bombo', 'Láser', 'Redoble']) {
  await page.getByRole('button', { name: pad }).click();
}
await page.getByRole('checkbox', { name: /Karaoke/ }).check();
await shot('11-pads');
await page.mouse.click(10, 10);
await page.getByRole('button', { name: 'Cerrar reproductor' }).click();
await nav('Inicio');
await page.getByRole('button', { name: 'Ajustes' }).click();
await shot('12-ajustes');
await page.getByRole('button', { name: 'Modo auto' }).click();
await shot('13-auto');
await page.getByRole('button', { name: 'Salir' }).click();
await page.getByRole('button', { name: 'Ajustes' }).click();
await page.getByRole('button', { name: 'Modo fiesta' }).click();
await shot('14-fiesta');
await page.getByRole('button', { name: 'Salir' }).click();
await nav('Biblioteca');
await page.getByRole('button', { name: 'Opciones de Neon' }).click();
await page.getByRole('button', { name: 'Crear tono' }).click();
await shot('15-tono');
const download = page.waitForEvent('download', { timeout: 30000 });
await page.getByRole('button', { name: 'Guardar tono' }).click();
if (!(await download).suggestedFilename().endsWith('.wav')) throw new Error('El tono no se generó');
await page.mouse.click(10, 10);
// Fondo negro puro: el reproductor no debe mostrar desenfoque ni degradados
await nav('Inicio');
await page.getByRole('button', { name: 'Personalizar' }).click();
await page.getByRole('checkbox', { name: 'Fondo negro puro' }).check();
await page.mouse.click(10, 10);
await page.getByRole('button', { name: 'Abrir reproductor' }).click();
await shot('16-negro');
await page.getByRole('button', { name: 'Cerrar reproductor' }).click();
await nav('Playlists');
await page.getByRole('button', { name: 'Nueva playlist' }).click();
await page.getByPlaceholder('Nombre').fill('Para estudiar');
await page.getByRole('button', { name: 'Guardar' }).click();
await shot('6-playlists');
// Separación en 4 pistas con el servidor simulado (no usa una cuenta real)
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
const stemFile = (await import('node:fs')).readFileSync(files[0]);
await page.route('https://api.replicate.com/**', (route) => {
  if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
  const url = route.request().url();
  if (url.endsWith('/files')) return route.fulfill({ headers: cors, json: { urls: { get: 'https://api.replicate.com/v1/files/x' } } });
  const stem = (name) => `https://api.replicate.com/stem/${name}`;
  if (url.includes('/stem/')) return route.fulfill({ headers: cors, body: stemFile, contentType: 'audio/wav' });
  return route.fulfill({
    headers: cors,
    json: { status: 'succeeded', urls: { get: url }, output: { vocals: stem('v'), drums: stem('d'), bass: stem('b'), other: stem('o') } },
  });
});
page.on('dialog', (dialog) => dialog.accept());
await nav('Biblioteca');
await page.getByRole('button', { name: /^Amanecer/ }).click();
await page.getByRole('button', { name: 'Abrir reproductor' }).click();
await page.getByRole('button', { name: 'Mezclador de pistas' }).click();
await page.getByRole('slider', { name: /Enfoque Vocal/ }).fill('0.7');
await shot('17-enfoque');
await page.getByRole('button', { name: 'Ajustes de API' }).click();
await page.getByLabel('API Key de Replicate').fill('r8_prueba');
await page.getByRole('button', { name: 'Guardar', exact: true }).click();
await page.getByRole('button', { name: 'Separar en 4 pistas' }).click();
const voice = page.getByRole('slider', { name: 'Volumen Voz' });
await voice.waitFor({ timeout: 30000 });
await page.waitForFunction(() => !document.querySelector('[aria-label="Volumen Voz"]').disabled, null, { timeout: 20000 });
await voice.fill('0.3');
await page.getByRole('button', { name: 'Silenciar Batería' }).click();
await page.getByRole('button', { name: 'Solo Bajo' }).click();
await shot('18-pistas');
const mixDownload = page.waitForEvent('download', { timeout: 30000 });
await page.getByRole('button', { name: 'Exportar mezcla' }).click();
if (!(await mixDownload).suggestedFilename().endsWith('mezcla.wav')) throw new Error('No se exportó la mezcla');
if (errors.length) throw new Error(errors.join('\n'));
await browser.close();
await server.close();
if (errors.length) throw new Error(errors.join('\n'));
console.log('Prueba correcta');
