const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const rootDir = path.resolve(__dirname, '..');
const versionJsonPath = path.join(rootDir, 'src', 'assets', 'version.json');
const versionHistPath = path.join(rootDir, 'src', 'assets', 'version_hist.json');
const packageJsonPath = path.join(rootDir, 'package.json');

// 1. Obtener fecha actual YYYY-MM-DD
const now = new Date();
const year = now.getFullYear();
const month = String(now.getMonth() + 1).padStart(2, '0');
const day = String(now.getDate()).padStart(2, '0');
const dateStr = `${year}-${month}-${day}`;
const packageDateStr = `${year}.${month}.${day}`;
const fullTimestamp = `${dateStr} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

// 2. Leer versión actual y calcular siguiente correlativo (-001, -002, etc.)
let currentVersion = '2026-08-10-001';
let currentDescription = 'REDABI Rastreo Documental Zip Optimizado';

if (fs.existsSync(versionJsonPath)) {
  try {
    const vData = JSON.parse(fs.readFileSync(versionJsonPath, 'utf-8'));
    if (vData.version) currentVersion = vData.version;
    if (vData.description) currentDescription = vData.description;
  } catch (e) {}
}

let seq = 1;
if (currentVersion.startsWith(dateStr)) {
  const parts = currentVersion.split('-');
  const lastPart = parts[parts.length - 1];
  if (!isNaN(parseInt(lastPart))) {
    seq = parseInt(lastPart) + 1;
  }
}

const newVersionStr = `${dateStr}-${String(seq).padStart(3, '0')}`;
const newPackageVersionStr = `${packageDateStr}.${String(seq).padStart(3, '0')}`;

// 3. Obtener cambios recientes de Git
let cambios = [];
try {
  const gitLog = execSync('git log -n 5 --pretty=format:"%s"', { cwd: rootDir, encoding: 'utf-8' });
  cambios = gitLog.split('\n').map(l => l.trim()).filter(l => l.length > 0 && !l.startsWith('build('));
} catch (e) {}

if (cambios.length === 0) {
  cambios = [
    'Optimización multihilo asíncrona de descargas ZIP en servidor C#',
    'Corrección de tipos numéricos en filtro de municipios',
    'Integración de modal animado Swal.fire para empaquetado de expedientes'
  ];
}

// 4. Generar nuevo version.json
const newVersionData = {
  version: newVersionStr,
  fecha: fullTimestamp,
  description: currentDescription,
  cambios: cambios
};

fs.writeFileSync(versionJsonPath, JSON.stringify(newVersionData, null, 2), 'utf-8');
console.log(`\n✅ Actualizado src/assets/version.json → Version: ${newVersionStr}`);

// 5. Generar o actualizar version_hist.json
let histData = [];
if (fs.existsSync(versionHistPath)) {
  try {
    histData = JSON.parse(fs.readFileSync(versionHistPath, 'utf-8'));
    if (!Array.isArray(histData)) histData = [];
  } catch (e) {
    histData = [];
  }
}

// Prepend nueva versión al inicio del historial
histData = [newVersionData, ...histData.filter(h => h.version !== newVersionStr)];
fs.writeFileSync(versionHistPath, JSON.stringify(histData, null, 2), 'utf-8');
console.log(`📜 Actualizado src/assets/version_hist.json con ${histData.length} registros en el historial`);

// 6. Actualizar package.json
if (fs.existsSync(packageJsonPath)) {
  try {
    const pkgData = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));
    pkgData.version = newPackageVersionStr;
    fs.writeFileSync(packageJsonPath, JSON.stringify(pkgData, null, 2), 'utf-8');
    console.log(`📦 Actualizado package.json → Version: ${newPackageVersionStr}`);
  } catch (e) {}
}

// 7. Compilar producción
console.log('\n🚀 Iniciando compilación de producción (npm run publicar)...');
execSync('npm run publicar', { cwd: rootDir, stdio: 'inherit' });

// 8. Commit y Push a Git
console.log('\n🐙 Ejecutando git add, commit y push...');
execSync('git add .', { cwd: rootDir, stdio: 'inherit' });
const commitMsg = `build(v${newVersionStr}): ${currentDescription}`;
try {
  execSync(`git commit -m "${commitMsg}"`, { cwd: rootDir, stdio: 'inherit' });
} catch (e) {
  console.log('Sin cambios pendientes para commit');
}
execSync('git push origin JPA', { cwd: rootDir, stdio: 'inherit' });

console.log(`\n🎉 ¡Proceso de versionalizado y publicación v${newVersionStr} completado exitosamente!`);
