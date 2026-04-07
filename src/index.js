const fs = require('fs');
const path = require('path');
const core = require('@actions/core');
const { GhostClient } = require('./ghost-client');
const { parseFrontmatter, convertToHtml } = require('./markdown');
const { deriveSlug } = require('./slug');
const { processImages, processFeatureImage } = require('./images');
const { getChangedFiles, getDeletedFileContent } = require('./changes');

function titleFromFilename(filename) {
  return path.basename(filename, path.extname(filename))
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function buildPostData(meta, html, slug, defaultStatus) {
  const post = {
    title: meta.title || titleFromFilename(slug),
    html,
    slug,
    status: meta.status || defaultStatus,
  };

  if (meta.tags) {
    post.tags = Array.isArray(meta.tags)
      ? meta.tags.map((t) => (typeof t === 'string' ? { name: t } : t))
      : [{ name: String(meta.tags) }];
  }
  if (meta.excerpt || meta.custom_excerpt) {
    post.custom_excerpt = meta.excerpt || meta.custom_excerpt;
  }
  if (meta.feature_image) {
    post.feature_image = meta.feature_image;
  }
  if (meta.featured != null) {
    post.featured = Boolean(meta.featured);
  }

  return post;
}

async function processFile(filePath, ghostClient, defaultStatus) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const { meta, body } = parseFrontmatter(content);
  let html = convertToHtml(body);
  const slug = deriveSlug(filePath, meta);

  html = await processImages(html, filePath, ghostClient);

  if (meta.feature_image) {
    meta.feature_image = await processFeatureImage(meta.feature_image, filePath, ghostClient);
  }

  const postData = buildPostData(meta, html, slug, defaultStatus);
  const existing = await ghostClient.getPostBySlug(slug);

  if (existing) {
    const updated = await ghostClient.updatePost(existing.id, postData, existing.updated_at);
    core.info(`Updated: "${updated.title}" (${slug})`);
    return { action: 'updated', title: updated.title, slug };
  }

  const created = await ghostClient.createPost(postData);
  core.info(`Created: "${created.title}" (${slug})`);
  return { action: 'created', title: created.title, slug };
}

async function processDelete(filePath, ghostClient) {
  const oldContent = getDeletedFileContent(filePath);
  let meta = {};
  if (oldContent) {
    const parsed = parseFrontmatter(oldContent);
    meta = parsed.meta;
  }

  const slug = deriveSlug(filePath, meta);
  const existing = await ghostClient.getPostBySlug(slug);

  if (!existing) {
    core.warning(`No Ghost post found for deleted file: ${filePath} (slug: ${slug})`);
    return null;
  }

  await ghostClient.unpublishPost(existing.id, existing.updated_at);
  core.info(`Unpublished: "${existing.title}" (${slug})`);
  return { action: 'unpublished', title: existing.title, slug };
}

async function run() {
  try {
    const ghostUrl = core.getInput('ghost-url', { required: true });
    const apiKey = core.getInput('ghost-admin-api-key', { required: true });
    const postsDir = core.getInput('posts-dir') || 'posts/';
    const defaultStatus = core.getInput('default-status') || 'draft';

    const ghostClient = new GhostClient(ghostUrl, apiKey);
    const { added, modified, deleted } = getChangedFiles(postsDir);

    const total = added.length + modified.length + deleted.length;
    if (total === 0) {
      core.info('No markdown files changed. Nothing to do.');
      return;
    }

    let created = 0;
    let updated = 0;
    let unpublished = 0;
    let errors = 0;
    const results = [];

    // Process added and modified files
    for (const filePath of [...added, ...modified]) {
      try {
        const result = await processFile(filePath, ghostClient, defaultStatus);
        if (result.action === 'created') created++;
        else updated++;
        results.push(result);
      } catch (e) {
        errors++;
        core.warning(`Failed to process ${filePath}: ${e.message}`);
        results.push({ action: 'error', slug: filePath, error: e.message });
      }
    }

    // Process deleted files
    for (const filePath of deleted) {
      try {
        const result = await processDelete(filePath, ghostClient);
        if (result) {
          unpublished++;
          results.push(result);
        }
      } catch (e) {
        errors++;
        core.warning(`Failed to unpublish ${filePath}: ${e.message}`);
        results.push({ action: 'error', slug: filePath, error: e.message });
      }
    }

    // Set outputs
    core.setOutput('created', created);
    core.setOutput('updated', updated);
    core.setOutput('unpublished', unpublished);
    core.setOutput('errors', errors);

    // Write summary
    core.summary.addHeading('Séance — Sync Results', 2);
    core.summary.addTable([
      [{ data: 'File', header: true }, { data: 'Action', header: true }, { data: 'Details', header: true }],
      ...results.map((r) => [
        r.slug,
        r.action,
        r.error || r.title || '',
      ]),
    ]);
    core.summary.addRaw(`\n**Created:** ${created} | **Updated:** ${updated} | **Unpublished:** ${unpublished} | **Errors:** ${errors}`);
    await core.summary.write();

    if (errors > 0 && created + updated + unpublished === 0) {
      core.setFailed('All operations failed');
    }
  } catch (e) {
    core.setFailed(e.message);
  }
}

run();
