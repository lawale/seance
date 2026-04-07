const yaml = require('js-yaml');
const { marked } = require('marked');

function parseFrontmatter(content) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) return { meta: {}, body: content };

  try {
    const meta = yaml.load(match[1]) || {};
    return { meta, body: match[2] };
  } catch {
    return { meta: {}, body: content };
  }
}

function convertToHtml(markdownBody) {
  return marked.parse(markdownBody);
}

module.exports = { parseFrontmatter, convertToHtml };
