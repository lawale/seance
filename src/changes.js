const { execSync } = require('child_process');
const path = require('path');
const core = require('@actions/core');

function getChangedFiles(postsDir) {
  const added = [];
  const modified = [];
  const deleted = [];

  let diffOutput;
  try {
    diffOutput = execSync(`git diff --name-status HEAD~1 HEAD -- "${postsDir}"`, {
      encoding: 'utf-8',
    });
  } catch {
    core.info('HEAD~1 not available (first commit?), falling back to diff-tree');
    try {
      diffOutput = execSync(`git diff-tree --no-commit-id --name-status -r HEAD -- "${postsDir}"`, {
        encoding: 'utf-8',
      });
    } catch (e) {
      core.warning(`Failed to detect changes: ${e.message}`);
      return { added, modified, deleted };
    }
  }

  for (const line of diffOutput.trim().split('\n')) {
    if (!line) continue;
    const parts = line.split('\t');
    const status = parts[0];
    const filePath = parts[parts.length - 1];

    if (!filePath.match(/\.(md|markdown)$/i)) continue;

    if (status === 'A') {
      added.push(filePath);
    } else if (status === 'M') {
      modified.push(filePath);
    } else if (status === 'D') {
      deleted.push(filePath);
    } else if (status.startsWith('R')) {
      // Rename: old path is parts[1], new path is parts[2]
      const oldPath = parts[1];
      const newPath = parts[2];
      if (oldPath.match(/\.(md|markdown)$/i)) deleted.push(oldPath);
      if (newPath.match(/\.(md|markdown)$/i)) added.push(newPath);
    }
  }

  core.info(`Changes detected: ${added.length} added, ${modified.length} modified, ${deleted.length} deleted`);
  return { added, modified, deleted };
}

function getDeletedFileContent(filePath) {
  try {
    return execSync(`git show HEAD~1:"${filePath}"`, { encoding: 'utf-8' });
  } catch {
    return null;
  }
}

module.exports = { getChangedFiles, getDeletedFileContent };
