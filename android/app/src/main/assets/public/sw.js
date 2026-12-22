/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "registerSW.js",
    "revision": "1872c500de691dce40960bb85481de07"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "e0b532dd1a8c17b3dba1cab08f187d6a"
  }, {
    "url": "pwa-512x512.png",
    "revision": "9f3fa9ba941d118802727c69253d7917"
  }, {
    "url": "pwa-192x192.png",
    "revision": "6525c15e3aa2fc19ee687276428e071a"
  }, {
    "url": "privacy-policy.html",
    "revision": "2d080567c5b06e680e5090f8548c9a5f"
  }, {
    "url": "index.html",
    "revision": "95679905b572e165be33fd7a36f3ea30"
  }, {
    "url": "icon.svg",
    "revision": "1d751db0eb870d2d510a2b6fb1d9c553"
  }, {
    "url": "feature-graphic.png",
    "revision": "585e4cfd002eb06b4dd0650483ed9899"
  }, {
    "url": "favicon.ico",
    "revision": "e3ca2f49ae5b50042f9c16fb74ed2747"
  }, {
    "url": "delete-data.html",
    "revision": "0971b63bbc3f732dbf07c4061eb324e2"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "264f8e4c21d41f1fa9da9cc008710503"
  }, {
    "url": "assets/localLlmWorker-CL0UXrbF.js",
    "revision": null
  }, {
    "url": "assets/index-D4nU_nEu.js",
    "revision": null
  }, {
    "url": "assets/index-BaZn9tRV.css",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_2026-12-20_195023_64c19ba0.png",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "264f8e4c21d41f1fa9da9cc008710503"
  }, {
    "url": "favicon.ico",
    "revision": "e3ca2f49ae5b50042f9c16fb74ed2747"
  }, {
    "url": "icon.svg",
    "revision": "1d751db0eb870d2d510a2b6fb1d9c553"
  }, {
    "url": "pwa-192x192.png",
    "revision": "6525c15e3aa2fc19ee687276428e071a"
  }, {
    "url": "pwa-512x512.png",
    "revision": "9f3fa9ba941d118802727c69253d7917"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "e0b532dd1a8c17b3dba1cab08f187d6a"
  }, {
    "url": "manifest.webmanifest",
    "revision": "5ebe34eacb381dd80d6a9c95d1b25abe"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html"), {
    denylist: [/^\/api\//, /^\/\.well-known\//]
  }));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
