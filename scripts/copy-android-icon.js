const fs = require('fs');
const path = require('path');

const src = path.join(__dirname, '..', 'assets', 'icon.png');
const resDir = path.join(__dirname, '..', 'android', 'app', 'src', 'main', 'res');

if (!fs.existsSync(src) || !fs.existsSync(resDir)) {
  console.log('Icon or Android res dir not found, skipping icon copy.');
  process.exit(0);
}

const mipmaps = ['mipmap-mdpi', 'mipmap-hdpi', 'mipmap-xhdpi', 'mipmap-xxhdpi', 'mipmap-xxxhdpi'];
for (const dir of mipmaps) {
  const targetDir = path.join(resDir, dir);
  if (fs.existsSync(targetDir)) {
    fs.copyFileSync(src, path.join(targetDir, 'ic_launcher.png'));
    fs.copyFileSync(src, path.join(targetDir, 'ic_launcher_round.png'));
    fs.copyFileSync(src, path.join(targetDir, 'ic_launcher_foreground.png'));
  }
}
console.log('Custom Android icon applied successfully!');
