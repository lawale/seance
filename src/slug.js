const path = require('path');

function deriveSlug(filename, frontmatter = {}) {
  if (frontmatter.slug) return frontmatter.slug;

  return path.basename(filename, path.extname(filename))
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-{2,}/g, '-')
    .replace(/^-|-$/g, '');
}

module.exports = { deriveSlug };
