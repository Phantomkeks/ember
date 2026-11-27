import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve, extname, sep} from 'node:path';

const root = resolve('dist');
const types = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.webmanifest': 'application/manifest+json'
};
createServer(async (request, response) => {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const relative = pathname.replace(/^\/ember\//, '/');
    const file = resolve(root, '.' + (relative.endsWith('/') ? relative + 'index.html' : relative));
    if (!file.startsWith(root + sep)) {
        response.writeHead(403);
        response.end();
        return;
    }
    try {
        const contents = await readFile(file);
        response.writeHead(200, {
            'Content-Type': types[extname(file)] || 'application/octet-stream',
            'Cache-Control': 'no-cache'
        });
        response.end(contents);
    } catch {
        response.writeHead(404);
        response.end('Not found');
    }
}).listen(4173, '0.0.0.0', () => {
    console.log('Ember test preview: http://localhost:4173');
});
