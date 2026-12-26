// Test helper: puts the real markup of index.html into the jsdom document.
import { readFileSync } from 'node:fs';

export function loadPage() {
  const html = readFileSync('index.html', 'utf-8');
  const body = html.slice(html.indexOf('<body>') + '<body>'.length, html.indexOf('<script'));
  document.body.innerHTML = body;
  document.body.className = '';
}

export const byId = (id) => document.getElementById(id);
