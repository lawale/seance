const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');
const FormData = require('form-data');
const https = require('https');
const http = require('http');
const { URL } = require('url');

class GhostClient {
  constructor(ghostUrl, adminApiKey) {
    this.ghostUrl = ghostUrl.replace(/\/+$/, '');
    const [id, secret] = adminApiKey.split(':');
    if (!id || !secret) throw new Error('Invalid API key format. Expected id:secret');
    this.keyId = id;
    this.secret = Buffer.from(secret, 'hex');
  }

  generateToken() {
    return jwt.sign({}, this.secret, {
      keyid: this.keyId,
      algorithm: 'HS256',
      expiresIn: '5m',
      audience: '/admin/',
    });
  }

  async request(method, endpoint, body = null, contentType = 'application/json') {
    const token = this.generateToken();
    const url = new URL(`${this.ghostUrl}/ghost/api/admin/${endpoint}`);

    return new Promise((resolve, reject) => {
      const transport = url.protocol === 'https:' ? https : http;
      const options = {
        method,
        hostname: url.hostname,
        port: url.port,
        path: url.pathname + url.search,
        headers: {
          Authorization: `Ghost ${token}`,
        },
      };

      if (body && contentType === 'application/json') {
        const data = JSON.stringify(body);
        options.headers['Content-Type'] = 'application/json';
        options.headers['Content-Length'] = Buffer.byteLength(data);
      }

      const req = transport.request(options, (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
          if (res.statusCode >= 400) {
            let msg = `HTTP ${res.statusCode}`;
            try {
              const parsed = JSON.parse(data);
              if (parsed.errors?.[0]?.message) msg = parsed.errors[0].message;
            } catch {}
            reject(new Error(msg));
            return;
          }
          try {
            resolve(JSON.parse(data));
          } catch {
            resolve(data);
          }
        });
      });

      req.on('error', reject);

      if (body && contentType === 'application/json') {
        req.write(JSON.stringify(body));
      }
      req.end();
    });
  }

  async getPostBySlug(slug) {
    try {
      const data = await this.request('GET', `posts/slug/${slug}/`);
      return data.posts?.[0] || null;
    } catch (e) {
      if (e.message.includes('404') || e.message.includes('Resource not found')) return null;
      throw e;
    }
  }

  async createPost(postData) {
    const data = await this.request('POST', 'posts/?source=html', { posts: [postData] });
    return data.posts[0];
  }

  async updatePost(postId, postData, updatedAt) {
    const payload = { ...postData, updated_at: updatedAt };
    const data = await this.request('PUT', `posts/${postId}/?source=html`, { posts: [payload] });
    return data.posts[0];
  }

  async unpublishPost(postId, updatedAt) {
    return this.updatePost(postId, { status: 'draft' }, updatedAt);
  }

  async uploadImage(filePath) {
    const token = this.generateToken();
    const url = new URL(`${this.ghostUrl}/ghost/api/admin/images/upload/`);
    const form = new FormData();
    form.append('file', fs.createReadStream(filePath), {
      filename: path.basename(filePath),
    });
    form.append('purpose', 'image');

    return new Promise((resolve, reject) => {
      const transport = url.protocol === 'https:' ? https : http;
      const options = {
        method: 'POST',
        hostname: url.hostname,
        port: url.port,
        path: url.pathname,
        headers: {
          ...form.getHeaders(),
          Authorization: `Ghost ${token}`,
        },
      };

      const req = transport.request(options, (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
          if (res.statusCode >= 400) {
            reject(new Error(`Image upload failed: HTTP ${res.statusCode}`));
            return;
          }
          try {
            const parsed = JSON.parse(data);
            resolve(parsed.images[0].url);
          } catch {
            reject(new Error('Failed to parse image upload response'));
          }
        });
      });

      req.on('error', reject);
      form.pipe(req);
    });
  }
}

module.exports = { GhostClient };
