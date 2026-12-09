import fs from 'fs';
import path from 'path';

const settingsFile = path.join(process.cwd(), 'data', 'settings.json');

export async function GET() {
  try {
    if (fs.existsSync(settingsFile)) {
      const data = fs.readFileSync(settingsFile, 'utf8');
      return Response.json(JSON.parse(data));
    }
  } catch(e) {}
  return Response.json({ antiCheat: true, record: false, notifications: true });
}

export async function POST(req) {
  try {
    const body = await req.json();
    if (!fs.existsSync(path.dirname(settingsFile))) {
      fs.mkdirSync(path.dirname(settingsFile), { recursive: true });
    }
    fs.writeFileSync(settingsFile, JSON.stringify(body));
    return Response.json({ success: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}
