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
];
const server = await preview({ preview: { port: 4173 } });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto('http://localhost:4173');
await page.locator('input[type=file]').first().setInputFiles(files);
await page.getByText('2 canciones nuevas').waitFor({ timeout: 60000 });
await page.screenshot({ path: 'shots/1-biblioteca.png' });
await page.getByRole('button', { name: /Amanecer/ }).first().click();
await page.getByRole('button', { name: 'Abrir reproductor' }).click();
await page.waitForTimeout(3000);
await page.screenshot({ path: 'shots/2-reproduciendo.png' });
await page.getByRole('button', { name: 'Mezclar', exact: true }).click();
await page.getByText('Mezclando').first().waitFor({ timeout: 5000 });
await page.getByRole('button', { name: 'Cerrar reproductor' }).click();
await page.getByRole('button', { name: 'Cola y Mix' }).click();
await page.screenshot({ path: 'shots/3-cola.png' });
await browser.close();
await server.close();
if (errors.length) throw new Error(errors.join('\n'));
console.log('Prueba correcta');
