/** A tiny DER reader: just enough to read the CMS (PKCS#7) signature inside a signed PDF. */

export interface Node {
  tag: number;
  /** Where the whole element (tag + length + value) starts and ends in the buffer. */
  start: number;
  end: number;
  /** Where the value starts. */
  valueStart: number;
  buf: Buffer;
}

export function read(buf: Buffer, offset = 0): Node {
  if (offset + 2 > buf.length) throw new Error('DER: out of data');
  const tag = buf[offset];
  if ((tag & 0x1f) === 0x1f) throw new Error('DER: long tags are not supported');
  let pos = offset + 1;
  let length = buf[pos++];
  if (length & 0x80) {
    const bytes = length & 0x7f;
    if (bytes === 0 || bytes > 4) throw new Error('DER: bad length');
    length = 0;
    for (let i = 0; i < bytes; i++) length = length * 256 + buf[pos++];
  }
  const end = pos + length;
  if (end > buf.length) throw new Error('DER: length past the end');
  return { tag, start: offset, end, valueStart: pos, buf };
}

export const value = (n: Node) => n.buf.subarray(n.valueStart, n.end);
export const raw = (n: Node) => n.buf.subarray(n.start, n.end);
export const isConstructed = (n: Node) => (n.tag & 0x20) !== 0;

export function children(n: Node): Node[] {
  const out: Node[] = [];
  let pos = n.valueStart;
  while (pos < n.end) {
    const child = read(n.buf, pos);
    out.push(child);
    pos = child.end;
  }
  return out;
}

export function oid(n: Node): string {
  if (n.tag !== 0x06) throw new Error('DER: not an OID');
  const bytes = value(n);
  const parts = [Math.floor(bytes[0] / 40), bytes[0] % 40];
  let acc = 0;
  for (let i = 1; i < bytes.length; i++) {
    acc = acc * 128 + (bytes[i] & 0x7f);
    if (!(bytes[i] & 0x80)) {
      parts.push(acc);
      acc = 0;
    }
  }
  return parts.join('.');
}

/** UTCTime or GeneralizedTime as an ISO date. */
export function time(n: Node): string | undefined {
  const s = value(n).toString('latin1');
  const m = n.tag === 0x17 ? /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?Z$/.exec(s) : /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?/.exec(s);
  if (!m) return undefined;
  const year = n.tag === 0x17 ? (Number(m[1]) < 50 ? 2000 : 1900) + Number(m[1]) : Number(m[1]);
  return new Date(Date.UTC(year, Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6] ?? 0))).toISOString();
}
