const fs = require('fs');
const path = require('path');
const core = require('@actions/core');

async function processImages(html, markdownFilePath, ghostClient) {
  const fileDir = path.dirname(markdownFilePath);
  const imgRegex = /<img\s[^>]*src="([^"]+)"[^>]*>/gi;

  let processed = html;
  const matches = [...html.matchAll(imgRegex)];

  for (const match of matches) {
    const src = match[1];
    if (src.startsWith('http://') || src.startsWith('https://')) continue;

    const absPath = path.resolve(fileDir, src);
    if (!fs.existsSync(absPath)) {
      core.warning(`Image not found: ${absPath} (referenced in ${markdownFilePath})`);
      continue;
    }

    try {
      const ghostUrl = await ghostClient.uploadImage(absPath);
      processed = processed.replace(src, ghostUrl);
      core.info(`Uploaded image: ${src} -> ${ghostUrl}`);
    } catch (e) {
      core.warning(`Failed to upload image ${src}: ${e.message}`);
    }
  }

  return processed;
}

async function processFeatureImage(featureImage, markdownFilePath, ghostClient) {
  if (!featureImage) return featureImage;
  if (featureImage.startsWith('http://') || featureImage.startsWith('https://')) return featureImage;

  const fileDir = path.dirname(markdownFilePath);
  const absPath = path.resolve(fileDir, featureImage);

  if (!fs.existsSync(absPath)) {
    core.warning(`Feature image not found: ${absPath}`);
    return featureImage;
  }

  try {
    const ghostUrl = await ghostClient.uploadImage(absPath);
    core.info(`Uploaded feature image: ${featureImage} -> ${ghostUrl}`);
    return ghostUrl;
  } catch (e) {
    core.warning(`Failed to upload feature image ${featureImage}: ${e.message}`);
    return featureImage;
  }
}

module.exports = { processImages, processFeatureImage };
