/**
 * Minimal SMTP catcher for end-to-end runs. The API sends real email through it
 * (SMTP_HOST=localhost), and tests read the captured messages over HTTP:
 *   GET    /messages?to=<address>  -> [{ to, subject, body }]
 *   DELETE /messages               -> clears the mailbox
 */
import http from 'node:http';
import net from 'node:net';

const SMTP_PORT = Number(process.env.MAILBOX_SMTP_PORT ?? 2525);
const HTTP_PORT = Number(process.env.MAILBOX_HTTP_PORT ?? 2526);

let messages = [];

function decodeQuotedPrintable(text) {
  return text
    .replace(/=\r?\n/g, '')
    .replace(/=([0-9A-F]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function parseMessage(raw, recipients) {
  const [head, ...rest] = raw.split(/\r?\n\r?\n/);
  const subject = /^Subject: (.*)$/im.exec(head)?.[1]?.trim() ?? '';
  const body = decodeQuotedPrintable(rest.join('\n\n')).replace(/&amp;/g, '&');
  return { to: recipients, subject, body };
}

net
  .createServer((socket) => {
    let buffer = '';
    let inData = false;
    let recipients = [];
    const reply = (line) => socket.write(`${line}\r\n`);
    reply('220 mailbox ready');

    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      while (true) {
        if (inData) {
          const end = buffer.indexOf('\r\n.\r\n');
          if (end === -1) return;
          messages.push(parseMessage(buffer.slice(0, end), recipients));
          buffer = buffer.slice(end + 5);
          inData = false;
          recipients = [];
          reply('250 OK');
          continue;
        }
        const newline = buffer.indexOf('\r\n');
        if (newline === -1) return;
        const line = buffer.slice(0, newline);
        buffer = buffer.slice(newline + 2);
        const command = line.split(' ')[0].toUpperCase();

        if (command === 'EHLO' || command === 'HELO') {
          socket.write('250-mailbox\r\n250-AUTH PLAIN LOGIN\r\n250 OK\r\n');
        } else if (command === 'AUTH') {
          if (/^AUTH LOGIN$/i.test(line)) reply('334 VXNlcm5hbWU6');
          else reply('235 Authenticated');
        } else if (command === 'MAIL') {
          reply('250 OK');
        } else if (command === 'RCPT') {
          recipients.push(/<([^>]+)>/.exec(line)?.[1]?.toLowerCase() ?? '');
          reply('250 OK');
        } else if (command === 'DATA') {
          inData = true;
          reply('354 End data with <CR><LF>.<CR><LF>');
        } else if (command === 'QUIT') {
          reply('221 Bye');
          socket.end();
          return;
        } else if (/^[A-Za-z0-9+/=]+$/.test(line)) {
          // Base64 credentials during AUTH LOGIN.
          reply(
            line === Buffer.from('mailbox').toString('base64')
              ? '334 UGFzc3dvcmQ6'
              : '235 Authenticated',
          );
        } else {
          reply('250 OK');
        }
      }
    });
    socket.on('error', () => undefined);
  })
  .listen(SMTP_PORT);

http
  .createServer((req, res) => {
    const url = new URL(req.url ?? '/', `http://localhost:${HTTP_PORT}`);
    if (req.method === 'DELETE') {
      messages = [];
      res.writeHead(204).end();
      return;
    }
    if (url.pathname === '/health') {
      res.writeHead(200).end('ok');
      return;
    }
    const to = url.searchParams.get('to')?.toLowerCase();
    const found = to ? messages.filter((m) => m.to.includes(to)) : messages;
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(found));
  })
  .listen(HTTP_PORT);
