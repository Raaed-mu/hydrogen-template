import { useMemo, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { Button } from './primitives';
import { copyText, downloadText } from '../../lib/format';

const KW = new Set(['if', 'else', 'elseif', 'foreach', 'for', 'while', 'do', 'until', 'switch', 'function', 'param', 'return', 'try', 'catch', 'finally', 'exit', 'continue', 'break', 'in', 'throw']);

function highlightLine(line: string) {
  const out: { t: string; c?: string }[] = [];
  const re = /(<#.*?#>|#.*$)|('(?:[^']|'')*'|"(?:[^"`]|`.)*")|(\$\{?[\w:]+\}?|\$\(|\$_)|(-(?:eq|ne|lt|le|gt|ge|like|notlike|match|notmatch|contains|notin|in|and|or|not|f|replace|split|join)\b)|(\b[A-Z][a-z]+-[A-Za-z]+\b)|(\b\d+(?:\.\d+)?(?:MB|GB|KB)?\b|\b0x[0-9A-Fa-f]+\b)|(\b[a-z]+\b)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    if (m.index > last) out.push({ t: line.slice(last, m.index) });
    if (m[1]) out.push({ t: m[0], c: 'tk-cm' });
    else if (m[2]) out.push({ t: m[0], c: 'tk-str' });
    else if (m[3]) out.push({ t: m[0], c: 'tk-var' });
    else if (m[4]) out.push({ t: m[0], c: 'tk-op' });
    else if (m[5]) out.push({ t: m[0], c: 'tk-cmd' });
    else if (m[6]) out.push({ t: m[0], c: 'tk-num' });
    else if (m[7]) out.push({ t: m[0], c: KW.has(m[0]) ? 'tk-kw' : undefined });
    last = m.index + m[0].length;
    if (m[0].length === 0) re.lastIndex++;
  }
  if (last < line.length) out.push({ t: line.slice(last) });
  return out;
}

export function CodeBlock({ code, filename, maxHeight = 420 }: { code: string; filename: string; maxHeight?: number | string }) {
  const [copied, setCopied] = useState(false);
  const lines = useMemo(() => {
    let inBlock = false;
    return code.split('\n').map((l) => {
      if (inBlock || l.trim().startsWith('<#')) {
        const ends = l.includes('#>');
        const wasIn = inBlock || l.trim().startsWith('<#');
        inBlock = wasIn && !ends;
        return [{ t: l, c: 'tk-cm' }];
      }
      return highlightLine(l);
    });
  }, [code]);
  return (
    <div className="code">
      <div className="code-head">
        <span className="mono" style={{ color: 'var(--accent)' }}>PS</span>
        <span className="mono ellipsis">{filename}</span>
        <span className="muted">· {lines.length} lines · PowerShell 5.1</span>
        <span className="spacer" />
        <Button size="xs" icon={copied ? <Check size={12} /> : <Copy size={12} />} onClick={async () => { const ok = await copyText(code); setCopied(ok); setTimeout(() => setCopied(false), 1600); }}>
          {copied ? 'Copied' : 'Copy'}
        </Button>
        <Button size="xs" icon={<Download size={12} />} onClick={() => downloadText(filename, code.replace(/\n/g, '\r\n'))}>Download</Button>
      </div>
      <pre style={{ maxHeight }}>
        {lines.map((parts, i) => (
          <div className="ln" key={i}>
            <i>{i + 1}</i>
            <span>{parts.map((p, j) => (p.c ? <span key={j} className={p.c}>{p.t}</span> : p.t))}</span>
          </div>
        ))}
      </pre>
    </div>
  );
}
