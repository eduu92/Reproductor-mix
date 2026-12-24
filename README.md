# Reproductor-mix

Reproductor de música offline para Android con transiciones tipo DJ.

## Instalar en el celular
1. En GitHub abre **Actions**, entra a la última ejecución de **Compilar APK**.
2. Descarga **reproductor-mix-apk**, descomprime e instala `app-debug.apk`.
3. Abre la app y pulsa **Escanear teléfono**.

## En PC
```bash
npm install
npm run dev
```

## Compilar el APK en tu PC
Requiere Android Studio (SDK) y JDK 21.
```bash
npm run build
npm run android:add      # solo la primera vez
npm run android:sync     # después de cada cambio
cd android && ./gradlew assembleDebug
```
APK: `android/app/build/outputs/apk/debug/app-debug.apk`
