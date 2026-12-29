/*
 * Uneix els dos builds en una sola carpeta dist/ per pujar al servidor:
 *   dist/index.html  -> landing (pàgina principal)
 *   dist/app.html    -> aplicació Vue (login, àrea privada, àlbum...)
 * El .htaccess envia a app.html qualsevol ruta que no sigui un fitxer.
 */
import { cpSync, existsSync, renameSync } from 'node:fs';

for (const f of ['dist/index.html', 'landing/dist/index.html']) {
  if (!existsSync(f)) throw new Error(`Falta ${f}: cal fer els dos builds abans d'unir-los`);
}
renameSync('dist/index.html', 'dist/app.html');
cpSync('landing/dist', 'dist', { recursive: true });
console.log('Landing i aplicació unides a dist/');
