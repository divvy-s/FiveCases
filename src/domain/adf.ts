import { object } from './values';

const blocks = ['paragraph', 'heading', 'bulletList', 'orderedList'];
const inline = ['text', 'hardBreak', 'mention', 'inlineCard'];
const children: ReadonlyMap<string, readonly string[]> = new Map([
  ['doc', blocks], ['paragraph', inline], ['heading', inline],
  ['bulletList', ['listItem']], ['orderedList', ['listItem']],
  ['listItem', ['paragraph', 'bulletList', 'orderedList']],
]);

function flatten(body: unknown): string | undefined {
  let nodes = 0, units = 0;
  const parts: string[] = [];

  function visit(node: unknown, allowed: readonly string[], depth: number): boolean {
    if (depth > 12 || ++nodes > 500 || !object(node)) return false;
    const { type, content, attrs, text, marks } = node;
    if (typeof type !== 'string' || !allowed.includes(type)) return false;
    if (marks !== undefined && (!Array.isArray(marks) || marks.length > 16 ||
        !marks.every((mark: unknown) => object(mark) && typeof mark.type === 'string' &&
          mark.type !== 'code' && mark.type !== 'strike'))) return false;
    if (type === 'doc' && node.version !== 1) return false;
    if (type === 'heading' && (!object(attrs) || typeof attrs.level !== 'number' ||
        !Number.isInteger(attrs.level) || attrs.level < 1 || attrs.level > 6)) return false;

    const allowedChildren = children.get(type);
    if (allowedChildren) {
      if (text !== undefined) return false;
      if (content === undefined && allowedChildren === inline) return true;
      if (!Array.isArray(content) || content.length > 500 || (!content.length && allowedChildren !== inline)) return false;
      if (type === 'listItem' && (!object(content[0]) || content[0].type !== 'paragraph')) return false;
      for (const child of content) if (!visit(child, allowedChildren, depth + 1)) return false;
      parts.push(' ');
      return true;
    }
    if (content !== undefined) return false;
    if (type === 'mention' && (!object(attrs) || typeof attrs.id !== 'string' || !attrs.id)) return false;
    if (type === 'inlineCard' && (!object(attrs) || typeof attrs.url !== 'string' || !attrs.url)) return false;
    if (type === 'text') {
      if (typeof text !== 'string' || !text || (units += text.length) > 8192) return false;
      // Adjacent styled runs can split a word, a negation, or a sensitive value.
      parts.push(text);
    } else {
      if (text !== undefined) return false;
      parts.push(type === 'hardBreak' ? ' ' : type === 'mention' ? ' [person] ' : ' [link] ');
    }
    return true;
  }

  if (visit(body, ['doc'], 1)) return parts.join('').replace(/\s+/gu, ' ').trim();
}

const secret = /\b(?:password|passcode|api[ _-]?key|(?:api|access|refresh|auth)[ _-]?token|bearer|private key|secret|token\s*[:=]|AKIA[A-Z0-9]{16}|gh[pousr]_|sk-|atatt3x)/i;
const personal = /\b(?:date of birth|dob|passport|social security|ssn|medical record|patient|credit card|bank account|aadhaar|home address)\b|\b\d{3}-\d{2}-\d{4}\b/i;
const unsafe = /[<>]|\b(?:javascript:|data:|best regards|kind regards|sent from my|automated (?:message|notification)|status (?:changed|updated|transitioned) (?:from|to))|[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/i;
const instruction = /\b(?:(?:ignore|disregard|override) (?:all |the )?(?:previous |prior |above |system )?instructions|system prompt|you are (?:an? )?(?:ai|assistant|chatgpt)|as an ai|(?:system|assistant|chatgpt)\s*:)/i;

export function excerpt(body: unknown): string | undefined {
  return sanitized(flatten(body));
}

export function sanitized(raw: string | undefined): string | undefined {
  if (!raw || [...raw].length > 420 || secret.test(raw) || personal.test(raw) ||
      unsafe.test(raw) || instruction.test(raw)) return;
  const text = raw
    .replace(/[^\s@]+@[^\s@]+/gu, '[email]')
    .replace(/\b(?:[a-z][a-z\d+.-]*:\/\/|www\.)\S+|\b(?:[\w-]+\.)+[a-z]{2,}(?:[/?#]\S*)?/gi, '[link]')
    .replace(/\b[A-Z][A-Z0-9_]*-\d+\b/gi, '[issue]')
    .replace(/(?:\+|\()?\d(?:[ ().-]*\d){6,}/g, '[phone]');
  const readable = text.replace(/\[(?:person|link|email|issue|phone)\]/g, ' ');
  if (/\b(?:see|refer to|details (?:in|at)|according to|only in|follow)\s+(?:the )?\[link\]/i.test(text)) return;
  if (/^(?:thanks|thank you|ok|okay|noted|acknowledged|sounds good)\b[^.!?]*[.!?]?$/i.test(text)) return;
  const length = [...text].length;
  if (length < 20 || length > 420 || (readable.match(/[\p{L}\p{N}]+/gu)?.length ?? 0) < 4) return;
  return text;
}
