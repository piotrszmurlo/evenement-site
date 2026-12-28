interface RichTextMark {
  type?: string;
  attrs?: {
    href?: string;
    target?: string;
    rel?: string;
  };
}

export interface RichTextNode {
  type?: string;
  text?: string;
  attrs?: {
    level?: number;
  };
  marks?: RichTextMark[];
  content?: RichTextNode[];
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function renderRichText(nodes: RichTextNode[] = []): string {
  return nodes.map(renderNode).join('');
}

function renderText(node: RichTextNode): string {
  let html = escapeHtml(node.text ?? '');

  for (const mark of node.marks ?? []) {
    switch (mark.type) {
      case 'bold':
        html = `<strong>${html}</strong>`;
        break;
      case 'italic':
        html = `<em>${html}</em>`;
        break;
      case 'underline':
        html = `<u>${html}</u>`;
        break;
      case 'strike':
        html = `<s>${html}</s>`;
        break;
      case 'code':
        html = `<code>${html}</code>`;
        break;
      case 'link': {
        const href = mark.attrs?.href;
        if (!href) break;

        const target = mark.attrs?.target ? ` target="${escapeHtml(mark.attrs.target)}"` : '';
        const rel = mark.attrs?.rel ? ` rel="${escapeHtml(mark.attrs.rel)}"` : '';
        html = `<a href="${escapeHtml(href)}"${target}${rel}>${html}</a>`;
        break;
      }
    }
  }

  return html;
}

function renderNode(node: RichTextNode): string {
  switch (node.type) {
    case 'paragraph':
      return `<p>${renderRichText(node.content)}</p>`;
    case 'heading': {
      const level = Math.min(Math.max(node.attrs?.level ?? 2, 1), 6);
      return `<h${level}>${renderRichText(node.content)}</h${level}>`;
    }
    case 'bulletList':
      return `<ul>${renderRichText(node.content)}</ul>`;
    case 'orderedList':
      return `<ol>${renderRichText(node.content)}</ol>`;
    case 'listItem':
      return `<li>${renderRichText(node.content)}</li>`;
    case 'blockquote':
      return `<blockquote>${renderRichText(node.content)}</blockquote>`;
    case 'horizontalRule':
      return '<hr />';
    case 'hardBreak':
      return '<br />';
    case 'text':
      return renderText(node);
    default:
      return renderRichText(node.content);
  }
}
