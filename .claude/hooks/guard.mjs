// Hook PreToolUse: pide confirmación antes de publicar o de tocar los datos reales de la academia y
// no deja editar el lockfile a mano. Recibe por stdin el JSON de la herramienta.
let input = '';
process.stdin.on('data', (c) => (input += c));
process.stdin.on('end', () => {
  let data;
  try {
    data = JSON.parse(input);
  } catch {
    return; // sin datos: no decide nada
  }
  const tool = data.tool_name ?? '';
  const args = data.tool_input ?? {};

  const decide = (permissionDecision, permissionDecisionReason) =>
    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: 'PreToolUse',
          permissionDecision,
          permissionDecisionReason,
        },
      }),
    );

  if (tool === 'Bash' || tool === 'PowerShell') {
    const cmd = String(args.command ?? '');
    if (/\bgit\b[^|;&\n]*\bpush\b/i.test(cmd)) {
      decide('ask', 'Subir a GitHub puede publicar la web de la academia: confirma antes.');
    } else if (
      /\bwrangler(\.cmd)?\s+(deploy|rollback|versions|preview|delete|triggers)\b/i.test(cmd) &&
      !/--dry-run\b/.test(cmd)
    ) {
      decide('ask', 'Cambia lo publicado en Cloudflare: confirma antes de ejecutarlo.');
    } else if (
      /\bsupabase(\.cmd)?\s+(db\s+(push|reset)|migration\s+(up|repair)|functions\s+deploy|link)/i.test(
        cmd,
      )
    ) {
      decide(
        'ask',
        'Cambio en la base de datos real de la academia: confirma antes de ejecutarlo.',
      );
    } else if (/\bstart:real\b|--mode[ =]development\b/i.test(cmd)) {
      decide(
        'ask',
        'Abre la app contra los datos reales. Para desarrollar basta con «npm start» (demo).',
      );
    }
    return;
  }

  // MCP de Supabase: leer el esquema es libre; consultar filas (datos personales, también de menores)
  // o cambiar algo necesita confirmación
  if (tool.startsWith('mcp__supabase__')) {
    const action = tool.slice('mcp__supabase__'.length);
    if (!/^(list_tables|list_extensions|list_migrations|search_docs|get_advisors)$/.test(action)) {
      decide(
        'ask',
        'Accede al proyecto real de Supabase (datos personales de alumnado): confirma.',
      );
    }
    return;
  }

  const file = String(args.file_path ?? args.notebook_path ?? '');
  if (/(^|[\\/])package-lock\.json$/i.test(file)) {
    decide('deny', 'package-lock.json no se edita a mano: usa npm install / npm uninstall.');
  }
});
