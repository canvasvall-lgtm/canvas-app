// Hook PostToolUse: pasa prettier al fichero recién editado, como exige la CI.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

let input = '';
process.stdin.on('data', (c) => (input += c));
process.stdin.on('end', () => {
  let file;
  try {
    file = JSON.parse(input).tool_input?.file_path;
  } catch {
    return;
  }
  const root = resolve(process.env.CLAUDE_PROJECT_DIR ?? '.');
  const prettier = join(root, 'node_modules/prettier/bin/prettier.cjs');
  if (!file || !/\.(tsx?|m?js|css|html|json|md|ya?ml)$/i.test(file)) return;
  if (relative(root, resolve(file)).startsWith('..') || !existsSync(prettier)) return;
  // Si el fichero tiene un error de sintaxis no se formatea; ya lo dirá la comprobación de tipos
  spawnSync(process.execPath, [prettier, '--write', '--log-level', 'silent', resolve(file)], {
    cwd: root,
  });
});
