const fs = require('fs');
const path = require('path');
const https = require('https');

const assets = [
  { name: 'welcome.png', url: 'https://www.figma.com/api/mcp/asset/3f85a0d6-5bce-40eb-b55b-65620f210ddc.png' },
  { name: 'login_hero.png', url: 'https://www.figma.com/api/mcp/asset/b60f1e11-ca9e-47d3-90ac-c654170e452a.png' },
  { name: 'face_scan_1.png', url: 'https://www.figma.com/api/mcp/asset/889361a2-11c4-41e4-8afd-e290ce96be9c.png' },
  { name: 'face_scan_2.png', url: 'https://www.figma.com/api/mcp/asset/8da2389f-9118-4076-807f-7c04d5930054.png' },
  { name: 'result_face.png', url: 'https://www.figma.com/api/mcp/asset/6e0b6a83-c452-4e15-b41e-742052bcbf57.png' },
  { name: 'author_sarah.png', url: 'https://www.figma.com/api/mcp/asset/fc7c42d6-69fc-4f37-b526-c0a285720a1f.png' },
  { name: 'article_morning.png', url: 'https://www.figma.com/api/mcp/asset/884f45b8-d45d-47c6-84e6-d20dac4cd49e.png' },
  { name: 'article_night.png', url: 'https://www.figma.com/api/mcp/asset/ee77bf6e-bee6-4704-99e9-df3714870e33.png' },
  { name: 'author_james.png', url: 'https://www.figma.com/api/mcp/asset/ce112f88-a4d4-4a39-a88a-da21ce3812d0.png' },
  { name: 'avatar_user.png', url: 'https://www.figma.com/api/mcp/asset/ee2e9090-0843-4c8e-8ee7-1ed91d786475.png' },
  { name: 'avatar_bot.png', url: 'https://www.figma.com/api/mcp/asset/dae9cd38-ea2d-4189-a09f-03d3a1528647.png' },
];

const targetDir = path.join(__dirname, '..', 'src', 'assets', 'images');
if (!fs.existsSync(targetDir)) {
  fs.mkdirSync(targetDir, { recursive: true });
}

function download(url, dest) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    https.get(url, (response) => {
      if (response.statusCode === 301 || response.statusCode === 302) {
        return download(response.headers.location, dest).then(resolve).catch(reject);
      }
      if (response.statusCode !== 200) {
        return reject(new Error(`Failed to get '${url}' (${response.statusCode})`));
      }
      response.pipe(file);
      file.on('finish', () => {
        file.close(() => resolve());
      });
    }).on('error', (err) => {
      fs.unlink(dest, () => {});
      reject(err);
    });
  });
}

async function run() {
  for (const item of assets) {
    const dest = path.join(targetDir, item.name);
    try {
      await download(item.url, dest);
      console.log(`Downloaded ${item.name} (${fs.statSync(dest).size} bytes)`);
    } catch (err) {
      console.error(`Error downloading ${item.name}: ${err.message}`);
    }
  }
}

run();

