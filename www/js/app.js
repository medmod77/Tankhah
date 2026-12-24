(() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __esm = (fn, res) => function __init() {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  };
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };

  // node_modules/@capacitor/core/dist/index.js
  var ExceptionCode, CapacitorException, getPlatformId, createCapacitor, initCapacitorGlobal, Capacitor, registerPlugin, WebPlugin, encode, decode, CapacitorCookiesPluginWeb, CapacitorCookies, readBlobAsBase64, normalizeHttpHeaders, buildUrlParams, buildRequestInit, CapacitorHttpPluginWeb, CapacitorHttp, SystemBarsStyle, SystemBarType, SystemBarsPluginWeb, SystemBars;
  var init_dist = __esm({
    "node_modules/@capacitor/core/dist/index.js"() {
      (function(ExceptionCode2) {
        ExceptionCode2["Unimplemented"] = "UNIMPLEMENTED";
        ExceptionCode2["Unavailable"] = "UNAVAILABLE";
      })(ExceptionCode || (ExceptionCode = {}));
      CapacitorException = class extends Error {
        constructor(message, code, data) {
          super(message);
          this.message = message;
          this.code = code;
          this.data = data;
        }
      };
      getPlatformId = (win) => {
        var _a, _b;
        if (win === null || win === void 0 ? void 0 : win.androidBridge) {
          return "android";
        } else if ((_b = (_a = win === null || win === void 0 ? void 0 : win.webkit) === null || _a === void 0 ? void 0 : _a.messageHandlers) === null || _b === void 0 ? void 0 : _b.bridge) {
          return "ios";
        } else {
          return "web";
        }
      };
      createCapacitor = (win) => {
        const capCustomPlatform = win.CapacitorCustomPlatform || null;
        const cap = win.Capacitor || {};
        const Plugins = cap.Plugins = cap.Plugins || {};
        const getPlatform = () => {
          return capCustomPlatform !== null ? capCustomPlatform.name : getPlatformId(win);
        };
        const isNativePlatform2 = () => getPlatform() !== "web";
        const isPluginAvailable = (pluginName) => {
          const plugin = registeredPlugins.get(pluginName);
          if (plugin === null || plugin === void 0 ? void 0 : plugin.platforms.has(getPlatform())) {
            return true;
          }
          if (getPluginHeader(pluginName)) {
            return true;
          }
          return false;
        };
        const getPluginHeader = (pluginName) => {
          var _a;
          return (_a = cap.PluginHeaders) === null || _a === void 0 ? void 0 : _a.find((h) => h.name === pluginName);
        };
        const handleError = (err) => win.console.error(err);
        const registeredPlugins = /* @__PURE__ */ new Map();
        const registerPlugin2 = (pluginName, jsImplementations = {}) => {
          const registeredPlugin = registeredPlugins.get(pluginName);
          if (registeredPlugin) {
            console.warn(`Capacitor plugin "${pluginName}" already registered. Cannot register plugins twice.`);
            return registeredPlugin.proxy;
          }
          const platform = getPlatform();
          const pluginHeader = getPluginHeader(pluginName);
          let jsImplementation;
          const loadPluginImplementation = async () => {
            if (!jsImplementation && platform in jsImplementations) {
              jsImplementation = typeof jsImplementations[platform] === "function" ? jsImplementation = await jsImplementations[platform]() : jsImplementation = jsImplementations[platform];
            } else if (capCustomPlatform !== null && !jsImplementation && "web" in jsImplementations) {
              jsImplementation = typeof jsImplementations["web"] === "function" ? jsImplementation = await jsImplementations["web"]() : jsImplementation = jsImplementations["web"];
            }
            return jsImplementation;
          };
          const createPluginMethod = (impl, prop) => {
            var _a, _b;
            if (pluginHeader) {
              const methodHeader = pluginHeader === null || pluginHeader === void 0 ? void 0 : pluginHeader.methods.find((m) => prop === m.name);
              if (methodHeader) {
                if (methodHeader.rtype === "promise") {
                  return (options) => cap.nativePromise(pluginName, prop.toString(), options);
                } else {
                  return (options, callback) => cap.nativeCallback(pluginName, prop.toString(), options, callback);
                }
              } else if (impl) {
                return (_a = impl[prop]) === null || _a === void 0 ? void 0 : _a.bind(impl);
              }
            } else if (impl) {
              return (_b = impl[prop]) === null || _b === void 0 ? void 0 : _b.bind(impl);
            } else {
              throw new CapacitorException(`"${pluginName}" plugin is not implemented on ${platform}`, ExceptionCode.Unimplemented);
            }
          };
          const createPluginMethodWrapper = (prop) => {
            let remove;
            const wrapper = (...args) => {
              const p = loadPluginImplementation().then((impl) => {
                const fn = createPluginMethod(impl, prop);
                if (fn) {
                  const p2 = fn(...args);
                  remove = p2 === null || p2 === void 0 ? void 0 : p2.remove;
                  return p2;
                } else {
                  throw new CapacitorException(`"${pluginName}.${prop}()" is not implemented on ${platform}`, ExceptionCode.Unimplemented);
                }
              });
              if (prop === "addListener") {
                p.remove = async () => remove();
              }
              return p;
            };
            wrapper.toString = () => `${prop.toString()}() { [capacitor code] }`;
            Object.defineProperty(wrapper, "name", {
              value: prop,
              writable: false,
              configurable: false
            });
            return wrapper;
          };
          const addListener = createPluginMethodWrapper("addListener");
          const removeListener = createPluginMethodWrapper("removeListener");
          const addListenerNative = (eventName, callback) => {
            const call = addListener({ eventName }, callback).then((callbackId) => callbackId);
            const remove = async () => {
              const callbackId = await call;
              await removeListener({
                eventName,
                callbackId
              });
            };
            const p = new Promise((resolve2) => call.then(() => resolve2({ remove })));
            p.remove = async () => {
              console.warn(`Using addListener() without 'await' is deprecated.`);
              await remove();
            };
            return p;
          };
          const proxy = new Proxy({}, {
            get(_, prop) {
              switch (prop) {
                // https://github.com/facebook/react/issues/20030
                case "$$typeof":
                  return void 0;
                case "toJSON":
                  return () => ({});
                case "addListener":
                  return pluginHeader ? addListenerNative : addListener;
                case "removeListener":
                  return removeListener;
                default:
                  return createPluginMethodWrapper(prop);
              }
            }
          });
          Plugins[pluginName] = proxy;
          registeredPlugins.set(pluginName, {
            name: pluginName,
            proxy,
            platforms: /* @__PURE__ */ new Set([...Object.keys(jsImplementations), ...pluginHeader ? [platform] : []])
          });
          return proxy;
        };
        if (!cap.convertFileSrc) {
          cap.convertFileSrc = (filePath) => filePath;
        }
        cap.getPlatform = getPlatform;
        cap.handleError = handleError;
        cap.isNativePlatform = isNativePlatform2;
        cap.isPluginAvailable = isPluginAvailable;
        cap.registerPlugin = registerPlugin2;
        cap.Exception = CapacitorException;
        cap.DEBUG = !!cap.DEBUG;
        cap.isLoggingEnabled = !!cap.isLoggingEnabled;
        return cap;
      };
      initCapacitorGlobal = (win) => win.Capacitor = createCapacitor(win);
      Capacitor = /* @__PURE__ */ initCapacitorGlobal(typeof globalThis !== "undefined" ? globalThis : typeof self !== "undefined" ? self : typeof window !== "undefined" ? window : typeof global !== "undefined" ? global : {});
      registerPlugin = Capacitor.registerPlugin;
      WebPlugin = class {
        constructor() {
          this.listeners = {};
          this.retainedEventArguments = {};
          this.windowListeners = {};
        }
        addListener(eventName, listenerFunc) {
          let firstListener = false;
          const listeners = this.listeners[eventName];
          if (!listeners) {
            this.listeners[eventName] = [];
            firstListener = true;
          }
          this.listeners[eventName].push(listenerFunc);
          const windowListener = this.windowListeners[eventName];
          if (windowListener && !windowListener.registered) {
            this.addWindowListener(windowListener);
          }
          if (firstListener) {
            this.sendRetainedArgumentsForEvent(eventName);
          }
          const remove = async () => this.removeListener(eventName, listenerFunc);
          const p = Promise.resolve({ remove });
          return p;
        }
        async removeAllListeners() {
          this.listeners = {};
          for (const listener in this.windowListeners) {
            this.removeWindowListener(this.windowListeners[listener]);
          }
          this.windowListeners = {};
        }
        notifyListeners(eventName, data, retainUntilConsumed) {
          const listeners = this.listeners[eventName];
          if (!listeners) {
            if (retainUntilConsumed) {
              let args = this.retainedEventArguments[eventName];
              if (!args) {
                args = [];
              }
              args.push(data);
              this.retainedEventArguments[eventName] = args;
            }
            return;
          }
          listeners.forEach((listener) => listener(data));
        }
        hasListeners(eventName) {
          var _a;
          return !!((_a = this.listeners[eventName]) === null || _a === void 0 ? void 0 : _a.length);
        }
        registerWindowListener(windowEventName, pluginEventName) {
          this.windowListeners[pluginEventName] = {
            registered: false,
            windowEventName,
            pluginEventName,
            handler: (event) => {
              this.notifyListeners(pluginEventName, event);
            }
          };
        }
        unimplemented(msg = "not implemented") {
          return new Capacitor.Exception(msg, ExceptionCode.Unimplemented);
        }
        unavailable(msg = "not available") {
          return new Capacitor.Exception(msg, ExceptionCode.Unavailable);
        }
        async removeListener(eventName, listenerFunc) {
          const listeners = this.listeners[eventName];
          if (!listeners) {
            return;
          }
          const index = listeners.indexOf(listenerFunc);
          if (index !== -1) {
            this.listeners[eventName].splice(index, 1);
          }
          if (!this.listeners[eventName].length) {
            this.removeWindowListener(this.windowListeners[eventName]);
          }
        }
        addWindowListener(handle) {
          window.addEventListener(handle.windowEventName, handle.handler);
          handle.registered = true;
        }
        removeWindowListener(handle) {
          if (!handle) {
            return;
          }
          window.removeEventListener(handle.windowEventName, handle.handler);
          handle.registered = false;
        }
        sendRetainedArgumentsForEvent(eventName) {
          const args = this.retainedEventArguments[eventName];
          if (!args) {
            return;
          }
          delete this.retainedEventArguments[eventName];
          args.forEach((arg) => {
            this.notifyListeners(eventName, arg);
          });
        }
      };
      encode = (str) => encodeURIComponent(str).replace(/%(2[346B]|5E|60|7C)/g, decodeURIComponent).replace(/[()]/g, escape);
      decode = (str) => str.replace(/(%[\dA-F]{2})+/gi, decodeURIComponent);
      CapacitorCookiesPluginWeb = class extends WebPlugin {
        async getCookies() {
          const cookies = document.cookie;
          const cookieMap = {};
          cookies.split(";").forEach((cookie) => {
            if (cookie.length <= 0)
              return;
            let [key, value] = cookie.replace(/=/, "CAP_COOKIE").split("CAP_COOKIE");
            key = decode(key).trim();
            value = decode(value).trim();
            cookieMap[key] = value;
          });
          return cookieMap;
        }
        async setCookie(options) {
          try {
            const encodedKey = encode(options.key);
            const encodedValue = encode(options.value);
            const expires = options.expires ? `; expires=${options.expires.replace("expires=", "")}` : "";
            const path = (options.path || "/").replace("path=", "");
            const domain = options.url != null && options.url.length > 0 ? `domain=${options.url}` : "";
            document.cookie = `${encodedKey}=${encodedValue || ""}${expires}; path=${path}; ${domain};`;
          } catch (error) {
            return Promise.reject(error);
          }
        }
        async deleteCookie(options) {
          try {
            document.cookie = `${options.key}=; Max-Age=0`;
          } catch (error) {
            return Promise.reject(error);
          }
        }
        async clearCookies() {
          try {
            const cookies = document.cookie.split(";") || [];
            for (const cookie of cookies) {
              document.cookie = cookie.replace(/^ +/, "").replace(/=.*/, `=;expires=${(/* @__PURE__ */ new Date()).toUTCString()};path=/`);
            }
          } catch (error) {
            return Promise.reject(error);
          }
        }
        async clearAllCookies() {
          try {
            await this.clearCookies();
          } catch (error) {
            return Promise.reject(error);
          }
        }
      };
      CapacitorCookies = registerPlugin("CapacitorCookies", {
        web: () => new CapacitorCookiesPluginWeb()
      });
      readBlobAsBase64 = async (blob) => new Promise((resolve2, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const base64String = reader.result;
          resolve2(base64String.indexOf(",") >= 0 ? base64String.split(",")[1] : base64String);
        };
        reader.onerror = (error) => reject(error);
        reader.readAsDataURL(blob);
      });
      normalizeHttpHeaders = (headers = {}) => {
        const originalKeys = Object.keys(headers);
        const loweredKeys = Object.keys(headers).map((k) => k.toLocaleLowerCase());
        const normalized = loweredKeys.reduce((acc, key, index) => {
          acc[key] = headers[originalKeys[index]];
          return acc;
        }, {});
        return normalized;
      };
      buildUrlParams = (params, shouldEncode = true) => {
        if (!params)
          return null;
        const output = Object.entries(params).reduce((accumulator, entry) => {
          const [key, value] = entry;
          let encodedValue;
          let item;
          if (Array.isArray(value)) {
            item = "";
            value.forEach((str) => {
              encodedValue = shouldEncode ? encodeURIComponent(str) : str;
              item += `${key}=${encodedValue}&`;
            });
            item.slice(0, -1);
          } else {
            encodedValue = shouldEncode ? encodeURIComponent(value) : value;
            item = `${key}=${encodedValue}`;
          }
          return `${accumulator}&${item}`;
        }, "");
        return output.substr(1);
      };
      buildRequestInit = (options, extra = {}) => {
        const output = Object.assign({ method: options.method || "GET", headers: options.headers }, extra);
        const headers = normalizeHttpHeaders(options.headers);
        const type = headers["content-type"] || "";
        if (typeof options.data === "string") {
          output.body = options.data;
        } else if (type.includes("application/x-www-form-urlencoded")) {
          const params = new URLSearchParams();
          for (const [key, value] of Object.entries(options.data || {})) {
            params.set(key, value);
          }
          output.body = params.toString();
        } else if (type.includes("multipart/form-data") || options.data instanceof FormData) {
          const form = new FormData();
          if (options.data instanceof FormData) {
            options.data.forEach((value, key) => {
              form.append(key, value);
            });
          } else {
            for (const key of Object.keys(options.data)) {
              form.append(key, options.data[key]);
            }
          }
          output.body = form;
          const headers2 = new Headers(output.headers);
          headers2.delete("content-type");
          output.headers = headers2;
        } else if (type.includes("application/json") || typeof options.data === "object") {
          output.body = JSON.stringify(options.data);
        }
        return output;
      };
      CapacitorHttpPluginWeb = class extends WebPlugin {
        /**
         * Perform an Http request given a set of options
         * @param options Options to build the HTTP request
         */
        async request(options) {
          const requestInit = buildRequestInit(options, options.webFetchExtra);
          const urlParams = buildUrlParams(options.params, options.shouldEncodeUrlParams);
          const url = urlParams ? `${options.url}?${urlParams}` : options.url;
          const response = await fetch(url, requestInit);
          const contentType = response.headers.get("content-type") || "";
          let { responseType = "text" } = response.ok ? options : {};
          if (contentType.includes("application/json")) {
            responseType = "json";
          }
          let data;
          let blob;
          switch (responseType) {
            case "arraybuffer":
            case "blob":
              blob = await response.blob();
              data = await readBlobAsBase64(blob);
              break;
            case "json":
              data = await response.json();
              break;
            case "document":
            case "text":
            default:
              data = await response.text();
          }
          const headers = {};
          response.headers.forEach((value, key) => {
            headers[key] = value;
          });
          return {
            data,
            headers,
            status: response.status,
            url: response.url
          };
        }
        /**
         * Perform an Http GET request given a set of options
         * @param options Options to build the HTTP request
         */
        async get(options) {
          return this.request(Object.assign(Object.assign({}, options), { method: "GET" }));
        }
        /**
         * Perform an Http POST request given a set of options
         * @param options Options to build the HTTP request
         */
        async post(options) {
          return this.request(Object.assign(Object.assign({}, options), { method: "POST" }));
        }
        /**
         * Perform an Http PUT request given a set of options
         * @param options Options to build the HTTP request
         */
        async put(options) {
          return this.request(Object.assign(Object.assign({}, options), { method: "PUT" }));
        }
        /**
         * Perform an Http PATCH request given a set of options
         * @param options Options to build the HTTP request
         */
        async patch(options) {
          return this.request(Object.assign(Object.assign({}, options), { method: "PATCH" }));
        }
        /**
         * Perform an Http DELETE request given a set of options
         * @param options Options to build the HTTP request
         */
        async delete(options) {
          return this.request(Object.assign(Object.assign({}, options), { method: "DELETE" }));
        }
      };
      CapacitorHttp = registerPlugin("CapacitorHttp", {
        web: () => new CapacitorHttpPluginWeb()
      });
      (function(SystemBarsStyle2) {
        SystemBarsStyle2["Dark"] = "DARK";
        SystemBarsStyle2["Light"] = "LIGHT";
        SystemBarsStyle2["Default"] = "DEFAULT";
      })(SystemBarsStyle || (SystemBarsStyle = {}));
      (function(SystemBarType2) {
        SystemBarType2["StatusBar"] = "StatusBar";
        SystemBarType2["NavigationBar"] = "NavigationBar";
      })(SystemBarType || (SystemBarType = {}));
      SystemBarsPluginWeb = class extends WebPlugin {
        async setStyle() {
          this.unavailable("not available for web");
        }
        async getStyle() {
          throw this.unavailable("not available for web");
        }
        async setAnimation() {
          this.unavailable("not available for web");
        }
        async show() {
          this.unavailable("not available for web");
        }
        async hide() {
          this.unavailable("not available for web");
        }
      };
      SystemBars = registerPlugin("SystemBars", {
        web: () => new SystemBarsPluginWeb()
      });
    }
  });

  // node_modules/@capacitor/filesystem/dist/esm/definitions.js
  var Directory, Encoding;
  var init_definitions = __esm({
    "node_modules/@capacitor/filesystem/dist/esm/definitions.js"() {
      (function(Directory2) {
        Directory2["Documents"] = "DOCUMENTS";
        Directory2["Data"] = "DATA";
        Directory2["Library"] = "LIBRARY";
        Directory2["Cache"] = "CACHE";
        Directory2["External"] = "EXTERNAL";
        Directory2["ExternalStorage"] = "EXTERNAL_STORAGE";
        Directory2["ExternalCache"] = "EXTERNAL_CACHE";
        Directory2["LibraryNoCloud"] = "LIBRARY_NO_CLOUD";
        Directory2["Temporary"] = "TEMPORARY";
      })(Directory || (Directory = {}));
      (function(Encoding2) {
        Encoding2["UTF8"] = "utf8";
        Encoding2["ASCII"] = "ascii";
        Encoding2["UTF16"] = "utf16";
      })(Encoding || (Encoding = {}));
    }
  });

  // node_modules/@capacitor/filesystem/dist/esm/web.js
  var web_exports = {};
  __export(web_exports, {
    FilesystemWeb: () => FilesystemWeb
  });
  function resolve(path) {
    const posix = path.split("/").filter((item) => item !== ".");
    const newPosix = [];
    posix.forEach((item) => {
      if (item === ".." && newPosix.length > 0 && newPosix[newPosix.length - 1] !== "..") {
        newPosix.pop();
      } else {
        newPosix.push(item);
      }
    });
    return newPosix.join("/");
  }
  function isPathParent(parent, children) {
    parent = resolve(parent);
    children = resolve(children);
    const pathsA = parent.split("/");
    const pathsB = children.split("/");
    return parent !== children && pathsA.every((value, index) => value === pathsB[index]);
  }
  var FilesystemWeb;
  var init_web = __esm({
    "node_modules/@capacitor/filesystem/dist/esm/web.js"() {
      init_dist();
      init_definitions();
      FilesystemWeb = class _FilesystemWeb extends WebPlugin {
        constructor() {
          super(...arguments);
          this.DB_VERSION = 1;
          this.DB_NAME = "Disc";
          this._writeCmds = ["add", "put", "delete"];
          this.downloadFile = async (options) => {
            var _a, _b;
            const requestInit = buildRequestInit(options, options.webFetchExtra);
            const response = await fetch(options.url, requestInit);
            let blob;
            if (!options.progress)
              blob = await response.blob();
            else if (!(response === null || response === void 0 ? void 0 : response.body))
              blob = new Blob();
            else {
              const reader = response.body.getReader();
              let bytes = 0;
              const chunks = [];
              const contentType = response.headers.get("content-type");
              const contentLength = parseInt(response.headers.get("content-length") || "0", 10);
              while (true) {
                const { done, value } = await reader.read();
                if (done)
                  break;
                chunks.push(value);
                bytes += (value === null || value === void 0 ? void 0 : value.length) || 0;
                const status = {
                  url: options.url,
                  bytes,
                  contentLength
                };
                this.notifyListeners("progress", status);
              }
              const allChunks = new Uint8Array(bytes);
              let position = 0;
              for (const chunk of chunks) {
                if (typeof chunk === "undefined")
                  continue;
                allChunks.set(chunk, position);
                position += chunk.length;
              }
              blob = new Blob([allChunks.buffer], { type: contentType || void 0 });
            }
            const result = await this.writeFile({
              path: options.path,
              directory: (_a = options.directory) !== null && _a !== void 0 ? _a : void 0,
              recursive: (_b = options.recursive) !== null && _b !== void 0 ? _b : false,
              data: blob
            });
            return { path: result.uri, blob };
          };
        }
        readFileInChunks(_options, _callback) {
          throw this.unavailable("Method not implemented.");
        }
        async initDb() {
          if (this._db !== void 0) {
            return this._db;
          }
          if (!("indexedDB" in window)) {
            throw this.unavailable("This browser doesn't support IndexedDB");
          }
          return new Promise((resolve2, reject) => {
            const request = indexedDB.open(this.DB_NAME, this.DB_VERSION);
            request.onupgradeneeded = _FilesystemWeb.doUpgrade;
            request.onsuccess = () => {
              this._db = request.result;
              resolve2(request.result);
            };
            request.onerror = () => reject(request.error);
            request.onblocked = () => {
              console.warn("db blocked");
            };
          });
        }
        static doUpgrade(event) {
          const eventTarget = event.target;
          const db = eventTarget.result;
          switch (event.oldVersion) {
            case 0:
            case 1:
            default: {
              if (db.objectStoreNames.contains("FileStorage")) {
                db.deleteObjectStore("FileStorage");
              }
              const store = db.createObjectStore("FileStorage", { keyPath: "path" });
              store.createIndex("by_folder", "folder");
            }
          }
        }
        async dbRequest(cmd, args) {
          const readFlag = this._writeCmds.indexOf(cmd) !== -1 ? "readwrite" : "readonly";
          return this.initDb().then((conn) => {
            return new Promise((resolve2, reject) => {
              const tx2 = conn.transaction(["FileStorage"], readFlag);
              const store = tx2.objectStore("FileStorage");
              const req = store[cmd](...args);
              req.onsuccess = () => resolve2(req.result);
              req.onerror = () => reject(req.error);
            });
          });
        }
        async dbIndexRequest(indexName, cmd, args) {
          const readFlag = this._writeCmds.indexOf(cmd) !== -1 ? "readwrite" : "readonly";
          return this.initDb().then((conn) => {
            return new Promise((resolve2, reject) => {
              const tx2 = conn.transaction(["FileStorage"], readFlag);
              const store = tx2.objectStore("FileStorage");
              const index = store.index(indexName);
              const req = index[cmd](...args);
              req.onsuccess = () => resolve2(req.result);
              req.onerror = () => reject(req.error);
            });
          });
        }
        getPath(directory, uriPath) {
          const cleanedUriPath = uriPath !== void 0 ? uriPath.replace(/^[/]+|[/]+$/g, "") : "";
          let fsPath = "";
          if (directory !== void 0)
            fsPath += "/" + directory;
          if (uriPath !== "")
            fsPath += "/" + cleanedUriPath;
          return fsPath;
        }
        async clear() {
          const conn = await this.initDb();
          const tx2 = conn.transaction(["FileStorage"], "readwrite");
          const store = tx2.objectStore("FileStorage");
          store.clear();
        }
        /**
         * Read a file from disk
         * @param options options for the file read
         * @return a promise that resolves with the read file data result
         */
        async readFile(options) {
          const path = this.getPath(options.directory, options.path);
          const entry = await this.dbRequest("get", [path]);
          if (entry === void 0)
            throw Error("File does not exist.");
          return { data: entry.content ? entry.content : "" };
        }
        /**
         * Write a file to disk in the specified location on device
         * @param options options for the file write
         * @return a promise that resolves with the file write result
         */
        async writeFile(options) {
          const path = this.getPath(options.directory, options.path);
          let data = options.data;
          const encoding = options.encoding;
          const doRecursive = options.recursive;
          const occupiedEntry = await this.dbRequest("get", [path]);
          if (occupiedEntry && occupiedEntry.type === "directory")
            throw Error("The supplied path is a directory.");
          const parentPath = path.substr(0, path.lastIndexOf("/"));
          const parentEntry = await this.dbRequest("get", [parentPath]);
          if (parentEntry === void 0) {
            const subDirIndex = parentPath.indexOf("/", 1);
            if (subDirIndex !== -1) {
              const parentArgPath = parentPath.substr(subDirIndex);
              await this.mkdir({
                path: parentArgPath,
                directory: options.directory,
                recursive: doRecursive
              });
            }
          }
          if (!encoding && !(data instanceof Blob)) {
            data = data.indexOf(",") >= 0 ? data.split(",")[1] : data;
            if (!this.isBase64String(data))
              throw Error("The supplied data is not valid base64 content.");
          }
          const now = Date.now();
          const pathObj = {
            path,
            folder: parentPath,
            type: "file",
            size: data instanceof Blob ? data.size : data.length,
            ctime: now,
            mtime: now,
            content: data
          };
          await this.dbRequest("put", [pathObj]);
          return {
            uri: pathObj.path
          };
        }
        /**
         * Append to a file on disk in the specified location on device
         * @param options options for the file append
         * @return a promise that resolves with the file write result
         */
        async appendFile(options) {
          const path = this.getPath(options.directory, options.path);
          let data = options.data;
          const encoding = options.encoding;
          const parentPath = path.substr(0, path.lastIndexOf("/"));
          const now = Date.now();
          let ctime = now;
          const occupiedEntry = await this.dbRequest("get", [path]);
          if (occupiedEntry && occupiedEntry.type === "directory")
            throw Error("The supplied path is a directory.");
          const parentEntry = await this.dbRequest("get", [parentPath]);
          if (parentEntry === void 0) {
            const subDirIndex = parentPath.indexOf("/", 1);
            if (subDirIndex !== -1) {
              const parentArgPath = parentPath.substr(subDirIndex);
              await this.mkdir({
                path: parentArgPath,
                directory: options.directory,
                recursive: true
              });
            }
          }
          if (!encoding && !this.isBase64String(data))
            throw Error("The supplied data is not valid base64 content.");
          if (occupiedEntry !== void 0) {
            if (occupiedEntry.content instanceof Blob) {
              throw Error("The occupied entry contains a Blob object which cannot be appended to.");
            }
            if (occupiedEntry.content !== void 0 && !encoding) {
              data = btoa(atob(occupiedEntry.content) + atob(data));
            } else {
              data = occupiedEntry.content + data;
            }
            ctime = occupiedEntry.ctime;
          }
          const pathObj = {
            path,
            folder: parentPath,
            type: "file",
            size: data.length,
            ctime,
            mtime: now,
            content: data
          };
          await this.dbRequest("put", [pathObj]);
        }
        /**
         * Delete a file from disk
         * @param options options for the file delete
         * @return a promise that resolves with the deleted file data result
         */
        async deleteFile(options) {
          const path = this.getPath(options.directory, options.path);
          const entry = await this.dbRequest("get", [path]);
          if (entry === void 0)
            throw Error("File does not exist.");
          const entries = await this.dbIndexRequest("by_folder", "getAllKeys", [IDBKeyRange.only(path)]);
          if (entries.length !== 0)
            throw Error("Folder is not empty.");
          await this.dbRequest("delete", [path]);
        }
        /**
         * Create a directory.
         * @param options options for the mkdir
         * @return a promise that resolves with the mkdir result
         */
        async mkdir(options) {
          const path = this.getPath(options.directory, options.path);
          const doRecursive = options.recursive;
          const parentPath = path.substr(0, path.lastIndexOf("/"));
          const depth = (path.match(/\//g) || []).length;
          const parentEntry = await this.dbRequest("get", [parentPath]);
          const occupiedEntry = await this.dbRequest("get", [path]);
          if (depth === 1)
            throw Error("Cannot create Root directory");
          if (occupiedEntry !== void 0)
            throw Error("Current directory does already exist.");
          if (!doRecursive && depth !== 2 && parentEntry === void 0)
            throw Error("Parent directory must exist");
          if (doRecursive && depth !== 2 && parentEntry === void 0) {
            const parentArgPath = parentPath.substr(parentPath.indexOf("/", 1));
            await this.mkdir({
              path: parentArgPath,
              directory: options.directory,
              recursive: doRecursive
            });
          }
          const now = Date.now();
          const pathObj = {
            path,
            folder: parentPath,
            type: "directory",
            size: 0,
            ctime: now,
            mtime: now
          };
          await this.dbRequest("put", [pathObj]);
        }
        /**
         * Remove a directory
         * @param options the options for the directory remove
         */
        async rmdir(options) {
          const { path, directory, recursive } = options;
          const fullPath = this.getPath(directory, path);
          const entry = await this.dbRequest("get", [fullPath]);
          if (entry === void 0)
            throw Error("Folder does not exist.");
          if (entry.type !== "directory")
            throw Error("Requested path is not a directory");
          const readDirResult = await this.readdir({ path, directory });
          if (readDirResult.files.length !== 0 && !recursive)
            throw Error("Folder is not empty");
          for (const entry2 of readDirResult.files) {
            const entryPath = `${path}/${entry2.name}`;
            const entryObj = await this.stat({ path: entryPath, directory });
            if (entryObj.type === "file") {
              await this.deleteFile({ path: entryPath, directory });
            } else {
              await this.rmdir({ path: entryPath, directory, recursive });
            }
          }
          await this.dbRequest("delete", [fullPath]);
        }
        /**
         * Return a list of files from the directory (not recursive)
         * @param options the options for the readdir operation
         * @return a promise that resolves with the readdir directory listing result
         */
        async readdir(options) {
          const path = this.getPath(options.directory, options.path);
          const entry = await this.dbRequest("get", [path]);
          if (options.path !== "" && entry === void 0)
            throw Error("Folder does not exist.");
          const entries = await this.dbIndexRequest("by_folder", "getAllKeys", [IDBKeyRange.only(path)]);
          const files = await Promise.all(entries.map(async (e) => {
            let subEntry = await this.dbRequest("get", [e]);
            if (subEntry === void 0) {
              subEntry = await this.dbRequest("get", [e + "/"]);
            }
            return {
              name: e.substring(path.length + 1),
              type: subEntry.type,
              size: subEntry.size,
              ctime: subEntry.ctime,
              mtime: subEntry.mtime,
              uri: subEntry.path
            };
          }));
          return { files };
        }
        /**
         * Return full File URI for a path and directory
         * @param options the options for the stat operation
         * @return a promise that resolves with the file stat result
         */
        async getUri(options) {
          const path = this.getPath(options.directory, options.path);
          let entry = await this.dbRequest("get", [path]);
          if (entry === void 0) {
            entry = await this.dbRequest("get", [path + "/"]);
          }
          return {
            uri: (entry === null || entry === void 0 ? void 0 : entry.path) || path
          };
        }
        /**
         * Return data about a file
         * @param options the options for the stat operation
         * @return a promise that resolves with the file stat result
         */
        async stat(options) {
          const path = this.getPath(options.directory, options.path);
          let entry = await this.dbRequest("get", [path]);
          if (entry === void 0) {
            entry = await this.dbRequest("get", [path + "/"]);
          }
          if (entry === void 0)
            throw Error("Entry does not exist.");
          return {
            name: entry.path.substring(path.length + 1),
            type: entry.type,
            size: entry.size,
            ctime: entry.ctime,
            mtime: entry.mtime,
            uri: entry.path
          };
        }
        /**
         * Rename a file or directory
         * @param options the options for the rename operation
         * @return a promise that resolves with the rename result
         */
        async rename(options) {
          await this._copy(options, true);
          return;
        }
        /**
         * Copy a file or directory
         * @param options the options for the copy operation
         * @return a promise that resolves with the copy result
         */
        async copy(options) {
          return this._copy(options, false);
        }
        async requestPermissions() {
          return { publicStorage: "granted" };
        }
        async checkPermissions() {
          return { publicStorage: "granted" };
        }
        /**
         * Function that can perform a copy or a rename
         * @param options the options for the rename operation
         * @param doRename whether to perform a rename or copy operation
         * @return a promise that resolves with the result
         */
        async _copy(options, doRename = false) {
          let { toDirectory } = options;
          const { to, from, directory: fromDirectory } = options;
          if (!to || !from) {
            throw Error("Both to and from must be provided");
          }
          if (!toDirectory) {
            toDirectory = fromDirectory;
          }
          const fromPath = this.getPath(fromDirectory, from);
          const toPath = this.getPath(toDirectory, to);
          if (fromPath === toPath) {
            return {
              uri: toPath
            };
          }
          if (isPathParent(fromPath, toPath)) {
            throw Error("To path cannot contain the from path");
          }
          let toObj;
          try {
            toObj = await this.stat({
              path: to,
              directory: toDirectory
            });
          } catch (_a) {
            const toPathComponents = to.split("/");
            toPathComponents.pop();
            const toPath2 = toPathComponents.join("/");
            if (toPathComponents.length > 0) {
              const toParentDirectory = await this.stat({
                path: toPath2,
                directory: toDirectory
              });
              if (toParentDirectory.type !== "directory") {
                throw new Error("Parent directory of the to path is a file");
              }
            }
          }
          if (toObj && toObj.type === "directory") {
            throw new Error("Cannot overwrite a directory with a file");
          }
          const fromObj = await this.stat({
            path: from,
            directory: fromDirectory
          });
          const updateTime = async (path, ctime2, mtime) => {
            const fullPath = this.getPath(toDirectory, path);
            const entry = await this.dbRequest("get", [fullPath]);
            entry.ctime = ctime2;
            entry.mtime = mtime;
            await this.dbRequest("put", [entry]);
          };
          const ctime = fromObj.ctime ? fromObj.ctime : Date.now();
          switch (fromObj.type) {
            // The "from" object is a file
            case "file": {
              const file = await this.readFile({
                path: from,
                directory: fromDirectory
              });
              if (doRename) {
                await this.deleteFile({
                  path: from,
                  directory: fromDirectory
                });
              }
              let encoding;
              if (!(file.data instanceof Blob) && !this.isBase64String(file.data)) {
                encoding = Encoding.UTF8;
              }
              const writeResult = await this.writeFile({
                path: to,
                directory: toDirectory,
                data: file.data,
                encoding
              });
              if (doRename) {
                await updateTime(to, ctime, fromObj.mtime);
              }
              return writeResult;
            }
            case "directory": {
              if (toObj) {
                throw Error("Cannot move a directory over an existing object");
              }
              try {
                await this.mkdir({
                  path: to,
                  directory: toDirectory,
                  recursive: false
                });
                if (doRename) {
                  await updateTime(to, ctime, fromObj.mtime);
                }
              } catch (_b) {
              }
              const contents = (await this.readdir({
                path: from,
                directory: fromDirectory
              })).files;
              for (const filename of contents) {
                await this._copy({
                  from: `${from}/${filename.name}`,
                  to: `${to}/${filename.name}`,
                  directory: fromDirectory,
                  toDirectory
                }, doRename);
              }
              if (doRename) {
                await this.rmdir({
                  path: from,
                  directory: fromDirectory
                });
              }
            }
          }
          return {
            uri: toPath
          };
        }
        isBase64String(str) {
          try {
            return btoa(atob(str)) == str;
          } catch (_a) {
            return false;
          }
        }
      };
      FilesystemWeb._debug = true;
    }
  });

  // node_modules/@capacitor/share/dist/esm/web.js
  var web_exports2 = {};
  __export(web_exports2, {
    ShareWeb: () => ShareWeb
  });
  var ShareWeb;
  var init_web2 = __esm({
    "node_modules/@capacitor/share/dist/esm/web.js"() {
      init_dist();
      ShareWeb = class extends WebPlugin {
        async canShare() {
          if (typeof navigator === "undefined" || !navigator.share) {
            return { value: false };
          } else {
            return { value: true };
          }
        }
        async share(options) {
          if (typeof navigator === "undefined" || !navigator.share) {
            throw this.unavailable("Share API not available in this browser");
          }
          await navigator.share({
            title: options.title,
            text: options.text,
            url: options.url
          });
          return {};
        }
      };
    }
  });

  // src/db.js
  var DB_NAME = "pettycash-db";
  var DB_VERSION = 1;
  var dbPromise = null;
  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve2, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("purchases")) {
          const s2 = db.createObjectStore("purchases", { keyPath: "id" });
          s2.createIndex("date", "date");
          s2.createIndex("requestCode", "requestCode");
        }
        if (!db.objectStoreNames.contains("photos")) {
          db.createObjectStore("photos", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("settings")) {
          db.createObjectStore("settings", { keyPath: "key" });
        }
      };
      req.onsuccess = () => resolve2(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }
  async function tx(store, mode, fn) {
    const db = await openDB();
    return new Promise((resolve2, reject) => {
      const t = db.transaction(store, mode);
      const s2 = t.objectStore(store);
      let result;
      const req = fn(s2);
      if (req) req.onsuccess = () => {
        result = req.result;
      };
      t.oncomplete = () => resolve2(result);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  }
  var DB = {
    async all(store) {
      return await tx(store, "readonly", (s2) => s2.getAll()) || [];
    },
    async get(store, key) {
      return await tx(store, "readonly", (s2) => s2.get(key));
    },
    async put(store, val) {
      return await tx(store, "readwrite", (s2) => s2.put(val));
    },
    async del(store, key) {
      return await tx(store, "readwrite", (s2) => s2.delete(key));
    },
    async clear(store) {
      return await tx(store, "readwrite", (s2) => s2.clear());
    },
    async getSetting(key, def) {
      const row = await this.get("settings", key);
      return row ? row.value : def;
    },
    async setSetting(key, value) {
      return this.put("settings", { key, value });
    }
  };
  var db_default = DB;

  // src/jalali.js
  var BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
  var FA_DIGITS = "\u06F0\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7\u06F8\u06F9";
  var AR_DIGITS = "\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669";
  var MONTHS = ["", "\u0641\u0631\u0648\u0631\u062F\u06CC\u0646", "\u0627\u0631\u062F\u06CC\u0628\u0647\u0634\u062A", "\u062E\u0631\u062F\u0627\u062F", "\u062A\u06CC\u0631", "\u0645\u0631\u062F\u0627\u062F", "\u0634\u0647\u0631\u06CC\u0648\u0631", "\u0645\u0647\u0631", "\u0622\u0628\u0627\u0646", "\u0622\u0630\u0631", "\u062F\u06CC", "\u0628\u0647\u0645\u0646", "\u0627\u0633\u0641\u0646\u062F"];
  function div(a, b) {
    return Math.trunc(a / b);
  }
  function mod(a, b) {
    return a - Math.trunc(a / b) * b;
  }
  function jalCal(jy, withoutLeap) {
    const bl = BREAKS.length;
    const gy = jy + 621;
    let leapJ = -14;
    let jp = BREAKS[0];
    let jm = 0;
    let jump = 0;
    let leap = 0;
    let i;
    for (i = 1; i < bl; i += 1) {
      jm = BREAKS[i];
      jump = jm - jp;
      if (jy < jm) break;
      leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
      jp = jm;
    }
    let n = jy - jp;
    leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
    if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
    const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
    const march = 20 + leapJ - leapG;
    if (!withoutLeap) {
      if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
      leap = mod(mod(n + 1, 33) - 1, 4);
      if (leap === -1) leap = 4;
    }
    return { leap, gy, march };
  }
  function g2d(gy, gm, gd) {
    let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
    d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
    return d;
  }
  function d2g(jdn) {
    let j = 4 * jdn + 139361631;
    j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
    const i = div(mod(j, 1461), 4) * 5 + 308;
    const gd = div(mod(i, 153), 5) + 1;
    const gm = mod(div(i, 153), 12) + 1;
    const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
    return { gy, gm, gd };
  }
  function j2d(jy, jm, jd) {
    const r = jalCal(jy, true);
    return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
  }
  function d2j(jdn) {
    const gy = d2g(jdn).gy;
    let jy = gy - 622;
    const r = jalCal(jy, false);
    const jdn1f = g2d(gy, 3, r.march);
    let k = jdn - jdn1f;
    if (k >= 0) {
      if (k <= 185) {
        return { jy: jy + 1, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 };
      }
      k -= 186;
    } else {
      jy -= 1;
      k += 179;
      if (r.leap === 1) k += 1;
    }
    return { jy: jy + 1, jm: 7 + div(k, 30), jd: mod(k, 30) + 1 };
  }
  function toJalaali(gy, gm, gd) {
    return d2j(g2d(gy, gm, gd));
  }
  function toGregorian(jy, jm, jd) {
    return d2g(j2d(jy, jm, jd));
  }
  function toEnglishDigits(value) {
    return String(value == null ? "" : value).replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d))).replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)));
  }
  function toPersianDigits(value) {
    return String(value == null ? "" : value).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);
  }
  function pad2(n) {
    return String(n).padStart(2, "0");
  }
  function isoFromParts(y, m, d) {
    return `${y}-${pad2(m)}-${pad2(d)}`;
  }
  function isJalaliLeap(jy) {
    return jalCal(jy, false).leap === 0;
  }
  function jalaliMonthLength(jy, jm) {
    if (jm <= 6) return 31;
    if (jm <= 11) return 30;
    return isJalaliLeap(jy) ? 30 : 29;
  }
  function jalaliMonthName(jm) {
    return MONTHS[jm] || "";
  }
  function isoToJalali(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
    if (!m) return null;
    const j = toJalaali(Number(m[1]), Number(m[2]), Number(m[3]));
    return { jy: j.jy, jm: j.jm, jd: j.jd };
  }
  function jalaliToIso(jy, jm, jd) {
    const g = toGregorian(Number(jy), Number(jm), Number(jd));
    return isoFromParts(g.gy, g.gm, g.gd);
  }
  function todayISO() {
    const d = /* @__PURE__ */ new Date();
    return isoFromParts(d.getFullYear(), d.getMonth() + 1, d.getDate());
  }
  function addDaysISO(iso, days) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
    if (!m) return iso;
    const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + Number(days || 0)));
    return isoFromParts(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
  }
  function formatJalali(iso, style = "long") {
    const j = isoToJalali(iso);
    if (!j) return "";
    if (style === "short") return toPersianDigits(`${j.jy}/${pad2(j.jm)}/${pad2(j.jd)}`);
    if (style === "dayMonth") return toPersianDigits(j.jd) + " " + MONTHS[j.jm];
    return toPersianDigits(j.jd) + " " + MONTHS[j.jm] + " " + toPersianDigits(j.jy);
  }
  function monthFirstOffset(jy, jm) {
    const g = toGregorian(jy, jm, 1);
    const jsDay = new Date(Date.UTC(g.gy, g.gm - 1, g.gd)).getUTCDay();
    return (jsDay + 1) % 7;
  }
  function gregorianMonthStartISO(now = /* @__PURE__ */ new Date()) {
    return isoFromParts(now.getFullYear(), now.getMonth() + 1, 1);
  }
  function periodStartISO(period, now = /* @__PURE__ */ new Date()) {
    if (period === "all") return null;
    if (period === "monthly") return gregorianMonthStartISO(now);
    const isoToday = isoFromParts(now.getFullYear(), now.getMonth() + 1, now.getDate());
    const j = isoToJalali(isoToday);
    return jalaliToIso(j.jy, j.jm, 1);
  }
  function periodEndISO(period, now = /* @__PURE__ */ new Date()) {
    if (period === "all") return null;
    if (period === "monthly") {
      const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      return isoFromParts(last.getFullYear(), last.getMonth() + 1, last.getDate());
    }
    const isoToday = isoFromParts(now.getFullYear(), now.getMonth() + 1, now.getDate());
    const j = isoToJalali(isoToday);
    return jalaliToIso(j.jy, j.jm, jalaliMonthLength(j.jy, j.jm));
  }
  function dateStamp(now = /* @__PURE__ */ new Date()) {
    return `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}-${pad2(now.getHours())}${pad2(now.getMinutes())}`;
  }

  // src/parser.js
  var FA_DIGITS2 = "\u06F0\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7\u06F8\u06F9";
  var AR_DIGITS2 = "\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669";
  function normalizeFa(s2) {
    return String(s2 || "").replace(/[۰-۹]/g, (d) => String(FA_DIGITS2.indexOf(d))).replace(/[٠-٩]/g, (d) => String(AR_DIGITS2.indexOf(d))).replace(/[يى]/g, "\u06CC").replace(/ك/g, "\u06A9").replace(/[ًٌٍَُِّْ]/g, "").replace(/\u200c/g, " ").replace(/[،؛,]/g, " ").replace(/\s+/g, " ").trim();
  }
  var NUM_WORDS = {
    "\u0635\u0641\u0631": 0,
    "\u06CC\u06A9": 1,
    "\u06CC\u0647": 1,
    "\u062F\u0648": 2,
    "\u0633\u0647": 3,
    "\u0686\u0647\u0627\u0631": 4,
    "\u067E\u0646\u062C": 5,
    "\u0634\u0634": 6,
    "\u0634\u06CC\u0634": 6,
    "\u0647\u0641\u062A": 7,
    "\u0647\u0634\u062A": 8,
    "\u0646\u0647": 9,
    "\u062F\u0647": 10,
    "\u06CC\u0627\u0632\u062F\u0647": 11,
    "\u062F\u0648\u0627\u0632\u062F\u0647": 12,
    "\u0633\u06CC\u0632\u062F\u0647": 13,
    "\u0686\u0647\u0627\u0631\u062F\u0647": 14,
    "\u067E\u0627\u0646\u0632\u062F\u0647": 15,
    "\u0634\u0627\u0646\u0632\u062F\u0647": 16,
    "\u0647\u0641\u062F\u0647": 17,
    "\u0647\u062C\u062F\u0647": 18,
    "\u0646\u0648\u0632\u062F\u0647": 19,
    "\u0628\u06CC\u0633\u062A": 20,
    "\u0633\u06CC": 30,
    "\u0686\u0647\u0644": 40,
    "\u067E\u0646\u062C\u0627\u0647": 50,
    "\u0634\u0635\u062A": 60,
    "\u0647\u0641\u062A\u0627\u062F": 70,
    "\u0647\u0634\u062A\u0627\u062F": 80,
    "\u0646\u0648\u062F": 90,
    "\u0635\u062F": 100,
    "\u06CC\u06A9\u0635\u062F": 100,
    "\u062F\u0648\u06CC\u0633\u062A": 200,
    "\u0633\u06CC\u0635\u062F": 300,
    "\u0686\u0647\u0627\u0631\u0635\u062F": 400,
    "\u067E\u0627\u0646\u0635\u062F": 500,
    "\u0634\u0634\u0635\u062F": 600,
    "\u0647\u0641\u062A\u0635\u062F": 700,
    "\u0647\u0634\u062A\u0635\u062F": 800,
    "\u0646\u0647\u0635\u062F": 900,
    "\u0646\u06CC\u0645": 0.5,
    "\u0631\u0628\u0639": 0.25
  };
  var MULT = { "\u0647\u0632\u0627\u0631": 1e3, "\u0645\u06CC\u0644\u06CC\u0648\u0646": 1e6, "\u0645\u06CC\u0644\u06CC\u0627\u0631\u062F": 1e9 };
  var CURRENCY = /* @__PURE__ */ new Set(["\u062A\u0648\u0645\u0627\u0646", "\u062A\u0648\u0645\u0646", "\u0631\u06CC\u0627\u0644", "\u062A"]);
  var UNIT_ALIASES = {
    "\u06A9\u06CC\u0644\u0648\u06AF\u0631\u0645": "\u06A9\u06CC\u0644\u0648\u06AF\u0631\u0645",
    "\u06A9\u06CC\u0644\u0648": "\u06A9\u06CC\u0644\u0648",
    "\u06A9\u06CC\u0644\u0648\u06CC\u06CC": "\u06A9\u06CC\u0644\u0648",
    "\u06AF\u0631\u0645": "\u06AF\u0631\u0645",
    "\u06AF\u0631\u0645\u06CC": "\u06AF\u0631\u0645",
    "\u0639\u062F\u062F": "\u0639\u062F\u062F",
    "\u062A\u0627": "\u0639\u062F\u062F",
    "\u062F\u0648\u0646\u0647": "\u0639\u062F\u062F",
    "\u062F\u0627\u0646\u0647": "\u0639\u062F\u062F",
    "\u0628\u0633\u062A\u0647": "\u0628\u0633\u062A\u0647",
    "\u067E\u0627\u06A9\u062A": "\u067E\u0627\u06A9\u062A",
    "\u062C\u0644\u062F": "\u062C\u0644\u062F",
    "\u062F\u0633\u062A\u06AF\u0627\u0647": "\u062F\u0633\u062A\u06AF\u0627\u0647",
    "\u0645\u062A\u0631": "\u0645\u062A\u0631",
    "\u0644\u06CC\u062A\u0631": "\u0644\u06CC\u062A\u0631",
    "\u06A9\u0627\u0631\u062A\u0646": "\u06A9\u0627\u0631\u062A\u0646",
    "\u062C\u0639\u0628\u0647": "\u062C\u0639\u0628\u0647",
    "\u0634\u0627\u0646\u0647": "\u0634\u0627\u0646\u0647",
    "\u062D\u0644\u0642\u0647": "\u062D\u0644\u0642\u0647",
    "\u062C\u0641\u062A": "\u062C\u0641\u062A",
    "\u062F\u0633\u062A": "\u062F\u0633\u062A",
    "\u0631\u0648\u0644": "\u0631\u0648\u0644",
    "\u0642\u0648\u0637\u06CC": "\u0642\u0648\u0637\u06CC",
    "\u06AF\u0648\u0646\u06CC": "\u06AF\u0648\u0646\u06CC",
    "\u06A9\u06CC\u0633\u0647": "\u06A9\u06CC\u0633\u0647",
    "\u0633\u0631\u06CC": "\u0633\u0631\u06CC",
    "\u0634\u0627\u062E\u0647": "\u0634\u0627\u062E\u0647",
    "\u0648\u0631\u0642": "\u0648\u0631\u0642",
    "\u062A\u062E\u062A\u0647": "\u062A\u062E\u062A\u0647",
    "\u0628\u0646\u062F": "\u0628\u0646\u062F",
    "\u0628\u0637\u0631\u06CC": "\u0628\u0637\u0631\u06CC",
    "\u0642\u0631\u0635": "\u0642\u0631\u0635",
    "\u0646\u0628\u0634\u06CC": "\u0646\u0628\u0634\u06CC",
    "\u0645\u06CC\u0644\u06AF\u0631\u062F": "\u0645\u06CC\u0644\u06AF\u0631\u062F"
  };
  var UNITS = new Set(Object.keys(UNIT_ALIASES));
  var STORE_WORDS = ["\u0641\u0631\u0648\u0634\u06AF\u0627\u0647", "\u0645\u063A\u0627\u0632\u0647", "\u0633\u0648\u067E\u0631\u0645\u0627\u0631\u06A9\u062A", "\u0647\u0627\u06CC\u067E\u0631", "\u0628\u0627\u0632\u0627\u0631", "\u0641\u0631\u0648\u0634\u0646\u062F\u0647", "\u0645\u0648\u0644", "\u067E\u062E\u0634"];
  var CODE_MARKERS = ["\u062F\u0631\u062E\u0648\u0627\u0633\u062A", "\u06A9\u062F", "\u0634\u0645\u0627\u0631\u0647", "\u0633\u0641\u0627\u0631\u0634"];
  var TAX_MARKERS = [["\u06A9\u062F", "\u0645\u0644\u06CC"], ["\u0634\u0645\u0627\u0631\u0647", "\u0645\u0644\u06CC"], ["\u06A9\u062F", "\u0627\u0642\u062A\u0635\u0627\u062F\u06CC"], ["\u0634\u0645\u0627\u0631\u0647", "\u0627\u0642\u062A\u0635\u0627\u062F\u06CC"]];
  var NOTE_MARKERS = ["\u062A\u0648\u0636\u06CC\u062D\u0627\u062A", "\u062A\u0648\u0636\u06CC\u062D", "\u06CC\u0627\u062F\u062F\u0627\u0634\u062A"];
  var DATE_HINTS = { "\u0627\u0645\u0631\u0648\u0632": 0, "\u062F\u06CC\u0631\u0648\u0632": -1, "\u067E\u0631\u06CC\u0631\u0648\u0632": -2 };
  function isNumToken(t) {
    return /^\d+([.,]\d+)?$/.test(t);
  }
  function isNumWord(t) {
    return t in NUM_WORDS || t in MULT;
  }
  function evalNumber(tokens) {
    let total = 0;
    let current = 0;
    let matched = false;
    for (const t of tokens) {
      if (isNumToken(t)) {
        current += parseFloat(t.replace(/,/g, ""));
        matched = true;
      } else if (t in NUM_WORDS) {
        current += NUM_WORDS[t];
        matched = true;
      } else if (t in MULT) {
        current = (current || 1) * MULT[t];
        total += current;
        current = 0;
        matched = true;
      } else {
        return null;
      }
    }
    return matched ? total + current : null;
  }
  function findNumberSpans(tokens) {
    const spans = [];
    let i = 0;
    while (i < tokens.length) {
      if (isNumToken(tokens[i]) || isNumWord(tokens[i])) {
        let j = i;
        while (j < tokens.length && (isNumToken(tokens[j]) || isNumWord(tokens[j]))) j += 1;
        const value = evalNumber(tokens.slice(i, j));
        if (value !== null) {
          spans.push({ start: i, end: j, value });
          i = j;
          continue;
        }
      }
      i += 1;
    }
    return spans;
  }
  function isPriceMarkerAt(tokens, i) {
    const t = tokens[i];
    if (!t) return false;
    if (t === "\u0642\u06CC\u0645\u062A" || t === "\u0645\u0628\u0644\u063A" || t === "\u0628\u0627\u0628\u062A") return true;
    if (t === "\u0628\u0647" && ["\u0642\u06CC\u0645\u062A", "\u0645\u0628\u0644\u063A", "\u0627\u0632\u0627\u06CC"].includes(tokens[i + 1])) return true;
    if (t === "\u0628\u0627" && tokens[i + 1] === "\u0642\u06CC\u0645\u062A") return true;
    return false;
  }
  function hasMultiplier(tokens, span) {
    for (let k = span.start; k < span.end; k += 1) {
      if (tokens[k] in MULT) return true;
    }
    return false;
  }
  function isUnitPriceContext(tokens, span) {
    const from = Math.max(0, span.start - 5);
    for (let k = from; k < span.start; k += 1) {
      if (tokens[k] === "\u0647\u0631" && UNITS.has(tokens[k + 1])) return true;
      if (tokens[k] === "\u0648\u0627\u062D\u062F" && ["\u0642\u06CC\u0645\u062A", "\u0646\u0631\u062E"].includes(tokens[k - 1])) return true;
      if (["\u06A9\u06CC\u0644\u0648\u06CC\u06CC", "\u0639\u062F\u062F\u06CC"].includes(tokens[k]) && k === span.start - 1) return true;
    }
    return false;
  }
  function currencyFactor(token) {
    return token === "\u0631\u06CC\u0627\u0644" ? 0.1 : 1;
  }
  function codeFromSpan(tokens, span) {
    const raw = tokens.slice(span.start, span.end);
    if (raw.length && raw.every((t) => /^\d+$/.test(t))) return raw.join("");
    return String(span.value);
  }
  function parsePurchase(text) {
    const norm = normalizeFa(text);
    const allTokens = norm.split(" ").filter(Boolean);
    const result = {
      name: "",
      qty: 1,
      unit: "",
      store: "",
      unitPrice: 0,
      total: 0,
      requestCode: "",
      taxId: "",
      note: "",
      date: "",
      raw: norm,
      unitPriceExplicit: false,
      totalExplicit: false
    };
    if (!allTokens.length) return result;
    for (const [word, offset] of Object.entries(DATE_HINTS)) {
      if (allTokens.includes(word)) {
        result.date = offset === 0 ? todayISO() : addDaysISO(todayISO(), offset);
        break;
      }
    }
    let tokens = allTokens;
    const noteIdx = allTokens.findIndex((t) => NOTE_MARKERS.includes(t));
    if (noteIdx >= 0) {
      result.note = allTokens.slice(noteIdx + 1).join(" ").trim();
      tokens = allTokens.slice(0, noteIdx);
      while (tokens.length && ["\u0628\u0627", "\u0648", "\u0628\u0647"].includes(tokens[tokens.length - 1])) tokens.pop();
    }
    tokens = tokens.filter((t) => !(t in DATE_HINTS));
    tokens = tokens.flatMap((t) => t.split(/[:：]/)).filter(Boolean);
    if (!tokens.length) return result;
    for (let i = 0; i < tokens.length && !result.taxId; i += 1) {
      for (const [a, b] of TAX_MARKERS) {
        if (tokens[i] !== a || tokens[i + 1] !== b) continue;
        let j = i + 2;
        while (tokens[j] === ":" || tokens[j] === "-" || tokens[j] === "\u0648") j += 1;
        const parts = [];
        while (tokens[j] && /^\d+$/.test(tokens[j])) {
          parts.push(tokens[j]);
          j += 1;
        }
        const val = parts.join("");
        if (val && val.length >= 6) {
          result.taxId = val;
          tokens = [...tokens.slice(0, i), ...tokens.slice(j)];
        }
        break;
      }
    }
    if (!tokens.length) return result;
    const spans = findNumberSpans(tokens);
    const isUnit = (token) => UNITS.has(token);
    let codeSpan = null;
    let codeMarkerIdx = -1;
    for (let i = 0; i < tokens.length; i += 1) {
      if (!CODE_MARKERS.includes(tokens[i])) continue;
      let j = i + 1;
      if (tokens[j] === "\u062E\u0631\u06CC\u062F") j += 1;
      while (tokens[j] === ":" || tokens[j] === "-") j += 1;
      const span = spans.find((s2) => s2.start === j);
      if (span) {
        result.requestCode = codeFromSpan(tokens, span);
        codeSpan = span;
        codeMarkerIdx = i;
        break;
      }
      const t = tokens[j];
      if (t && /[0-9a-z]/i.test(t) && !CURRENCY.has(t) && !isUnit(t) && t !== "\u0627\u0632" && !STORE_WORDS.includes(t)) {
        result.requestCode = t;
        codeSpan = { start: j, end: j + 1, value: 0 };
        codeMarkerIdx = i;
        break;
      }
    }
    const currencySpans = spans.filter((s2) => s2 !== codeSpan && tokens[s2.end] && CURRENCY.has(tokens[s2.end]));
    let unitPriceSpan = null;
    let totalSpan = null;
    for (const s2 of currencySpans) {
      if (isUnitPriceContext(tokens, s2)) {
        if (!unitPriceSpan) unitPriceSpan = s2;
      } else if (!totalSpan) {
        totalSpan = s2;
      }
    }
    let qtySpan = null;
    let qtyUnitIdx = -1;
    for (const s2 of spans) {
      if (s2 === codeSpan || currencySpans.includes(s2)) continue;
      const next = tokens[s2.end];
      if (next && isUnit(next)) {
        qtySpan = s2;
        qtyUnitIdx = s2.end;
        result.unit = UNIT_ALIASES[next];
        break;
      }
    }
    if (!qtySpan) {
      for (const s2 of spans) {
        if (s2 === codeSpan || currencySpans.includes(s2)) continue;
        if (s2.value > 0 && s2.value < 1e3) {
          qtySpan = s2;
          break;
        }
      }
    }
    if (!qtySpan) {
      const u2 = tokens.find((t) => isUnit(t));
      if (u2 && UNIT_ALIASES[u2] !== "\u0639\u062F\u062F") result.unit = UNIT_ALIASES[u2];
    }
    if (!unitPriceSpan && !totalSpan) {
      const candidates = spans.filter(
        (s2) => s2 !== codeSpan && s2 !== qtySpan && !(tokens[s2.end] && isUnit(tokens[s2.end])) && (hasMultiplier(tokens, s2) || s2.value >= 1e3)
      );
      for (const s2 of candidates) {
        if (isUnitPriceContext(tokens, s2) && !unitPriceSpan) unitPriceSpan = s2;
        else if (!totalSpan) totalSpan = s2;
      }
    }
    if (unitPriceSpan) {
      const factor = currencyFactor(tokens[unitPriceSpan.end]);
      result.unitPrice = Math.round(unitPriceSpan.value * factor);
    }
    if (totalSpan) {
      const factor = currencyFactor(tokens[totalSpan.end]);
      result.total = Math.round(totalSpan.value * factor);
    }
    const qtyValue = qtySpan ? qtySpan.value : 1;
    result.qty = qtyValue > 0 ? qtyValue : 1;
    if (result.unitPrice && !result.total) {
      result.total = Math.round(result.unitPrice * result.qty);
    } else if (result.total && !result.unitPrice) {
      result.unitPrice = Math.round(result.total / result.qty);
    }
    const priceSpans = [unitPriceSpan, totalSpan].filter(Boolean);
    result.unitPriceExplicit = !!unitPriceSpan;
    result.totalExplicit = !!totalSpan;
    let storeStart = -1;
    let storeEnd = tokens.length;
    const fromIdx = tokens.indexOf("\u0627\u0632");
    if (fromIdx >= 0 && fromIdx + 1 < tokens.length) {
      storeStart = fromIdx + 1;
    } else {
      const sw = tokens.findIndex((t) => STORE_WORDS.includes(t));
      if (sw >= 0) storeStart = sw + 1;
    }
    if (storeStart >= 0 && storeStart < tokens.length) {
      for (let j = storeStart; j < tokens.length; j += 1) {
        if (isPriceMarkerAt(tokens, j) || CODE_MARKERS.includes(tokens[j]) || CURRENCY.has(tokens[j])) {
          storeEnd = j;
          break;
        }
        const sp = spans.find((s2) => s2.start === j);
        if (sp && (sp === qtySpan || sp === codeSpan || priceSpans.includes(sp))) {
          storeEnd = j;
          break;
        }
        if (isUnit(tokens[j]) && CODE_MARKERS.includes(tokens[j - 1])) {
          storeEnd = j;
          break;
        }
      }
      const rawStoreTokens = tokens.slice(storeStart, storeEnd).filter((t) => t !== "\u0648" && !CURRENCY.has(t));
      let storeTokens = rawStoreTokens.filter((t) => !STORE_WORDS.includes(t));
      if (!storeTokens.length) storeTokens = rawStoreTokens;
      result.store = storeTokens.join(" ").trim();
    } else {
      storeStart = -1;
    }
    let nameEnd = tokens.length;
    const storeIdx = tokens.findIndex((t) => STORE_WORDS.includes(t));
    const priceIdx = tokens.findIndex((t, i) => isPriceMarkerAt(tokens, i));
    const firstPriceSpan = priceSpans.reduce((min, s2) => s2.start < min ? s2.start : min, tokens.length);
    const firstCodeIdx = codeMarkerIdx >= 0 ? codeMarkerIdx : tokens.findIndex((t) => CODE_MARKERS.includes(t));
    [fromIdx, storeIdx, priceIdx, firstCodeIdx, firstPriceSpan].forEach((i) => {
      if (i >= 0 && i < nameEnd) nameEnd = i;
    });
    const skip = /* @__PURE__ */ new Set();
    if (qtySpan) for (let k = qtySpan.start; k < qtySpan.end; k += 1) skip.add(k);
    if (qtyUnitIdx >= 0 && qtyUnitIdx < nameEnd) skip.add(qtyUnitIdx);
    if (!qtySpan && result.unit) {
      const ui = tokens.findIndex((t) => UNIT_ALIASES[t] === result.unit);
      if (ui >= 0 && ui < nameEnd) skip.add(ui);
    }
    if (codeSpan) for (let k = codeSpan.start; k < codeSpan.end; k += 1) skip.add(k);
    const nameTokens = [];
    for (let k = 0; k < nameEnd; k += 1) {
      if (skip.has(k)) continue;
      if (storeStart >= 0 && k >= storeStart && k < storeEnd) continue;
      if (k === fromIdx) continue;
      nameTokens.push(tokens[k]);
    }
    while (nameTokens.length && ["\u0648", "\u062E\u0631\u06CC\u062F", "\u062B\u0628\u062A", "\u06CC\u06A9", "\u0644\u0637\u0641\u0627", "\u0644\u0637\u0641\u0627\u064B"].includes(nameTokens[0])) nameTokens.shift();
    while (nameTokens.length && ["\u0648", "\u0627\u0632", "\u0628\u0647", "\u0628\u0627"].includes(nameTokens[nameTokens.length - 1])) nameTokens.pop();
    result.name = nameTokens.join(" ").trim();
    if (!result.name) {
      const fallback = [];
      for (let k = 0; k < tokens.length; k += 1) {
        if (skip.has(k)) continue;
        if (storeStart >= 0 && k >= storeStart && k < storeEnd) continue;
        const t = tokens[k];
        if (CURRENCY.has(t) || CODE_MARKERS.includes(t) || STORE_WORDS.includes(t) || isUnit(t) || isPriceMarkerAt(tokens, k)) continue;
        if (spans.some((s2) => k >= s2.start && k < s2.end)) continue;
        if (["\u0627\u0632", "\u0628\u0647", "\u0628\u0627", "\u0648", "\u062E\u0631\u06CC\u062F", "\u062B\u0628\u062A"].includes(t)) continue;
        fallback.push(t);
        if (fallback.length >= 4) break;
      }
      result.name = fallback.join(" ").trim();
    }
    return result;
  }

  // src/excel.js
  function getXLSX() {
    const X = globalThis.XLSX;
    if (!X) throw new Error("\u06A9\u062A\u0627\u0628\u062E\u0627\u0646\u0647 \u0627\u06A9\u0633\u0644 \u0628\u0627\u0631\u06AF\u0630\u0627\u0631\u06CC \u0646\u0634\u062F\u0647 \u0627\u0633\u062A.");
    return X;
  }
  function normHeader(v) {
    return normalizeFa(String(v == null ? "" : v)).replace(/تومان|تومن|ریال/g, " ").replace(/[()\[\]{}:：\-_/\\*•]/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
  }
  var HEADER_ALIASES = {
    name: ["\u0646\u0627\u0645 \u062E\u0631\u06CC\u062F", "\u0646\u0627\u0645 \u06A9\u0627\u0644\u0627", "\u0634\u0631\u062D \u06A9\u0627\u0644\u0627", "\u06A9\u0627\u0644\u0627", "\u0639\u0646\u0648\u0627\u0646 \u06A9\u0627\u0644\u0627", "\u0639\u0646\u0648\u0627\u0646", "\u0646\u0627\u0645"],
    unit: ["\u0648\u0627\u062D\u062F", "\u0648\u0627\u062D\u062F \u0627\u0646\u062F\u0627\u0632\u0647 \u06AF\u06CC\u0631\u06CC", "\u0648\u0627\u062D\u062F \u0633\u0646\u062C\u0634", "\u06CC\u06A9\u0627"],
    code: ["\u06A9\u062F \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u062E\u0631\u06CC\u062F", "\u0634\u0645\u0627\u0631\u0647 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u062E\u0631\u06CC\u062F", "\u06A9\u062F \u062F\u0631\u062E\u0648\u0627\u0633\u062A", "\u0634\u0645\u0627\u0631\u0647 \u062F\u0631\u062E\u0648\u0627\u0633\u062A", "\u062F\u0631\u062E\u0648\u0627\u0633\u062A \u062E\u0631\u06CC\u062F", "\u06A9\u062F \u0633\u0641\u0627\u0631\u0634", "\u0634\u0645\u0627\u0631\u0647 \u0633\u0641\u0627\u0631\u0634", "\u06A9\u062F \u067E\u06CC\u06AF\u06CC\u0631\u06CC"],
    qty: ["\u062A\u0639\u062F\u0627\u062F", "\u0645\u0642\u062F\u0627\u0631"],
    store: ["\u0641\u0631\u0648\u0634\u06AF\u0627\u0647 \u062E\u0631\u06CC\u062F", "\u0646\u0627\u0645 \u0641\u0631\u0648\u0634\u06AF\u0627\u0647", "\u0641\u0631\u0648\u0634\u06AF\u0627\u0647", "\u0641\u0631\u0648\u0634\u0646\u062F\u0647", "\u0645\u063A\u0627\u0632\u0647", "\u062A\u0627\u0645\u06CC\u0646 \u06A9\u0646\u0646\u062F\u0647"],
    taxId: ["\u06A9\u062F \u0645\u0644\u06CC \u0634\u0645\u0627\u0631\u0647 \u0627\u0642\u062A\u0635\u0627\u062F\u06CC", "\u06A9\u062F \u0645\u0644\u06CC", "\u0634\u0645\u0627\u0631\u0647 \u0627\u0642\u062A\u0635\u0627\u062F\u06CC", "\u06A9\u062F \u0627\u0642\u062A\u0635\u0627\u062F\u06CC"],
    unitPrice: ["\u0642\u06CC\u0645\u062A \u0648\u0627\u062D\u062F", "\u0642\u06CC\u0645\u062A \u0647\u0631 \u0648\u0627\u062D\u062F", "\u0646\u0631\u062E \u0648\u0627\u062D\u062F", "\u0646\u0631\u062E", "\u0642\u06CC\u0645\u062A \u0647\u0631 \u06A9\u06CC\u0644\u0648"],
    total: ["\u0642\u06CC\u0645\u062A \u06A9\u0644 \u062E\u0631\u06CC\u062F", "\u0642\u06CC\u0645\u062A \u06A9\u0644", "\u0642\u06CC\u0645\u062A \u062E\u0631\u06CC\u062F", "\u0645\u0628\u0644\u063A \u06A9\u0644", "\u0645\u0628\u0644\u063A \u062E\u0631\u06CC\u062F", "\u062C\u0645\u0639 \u06A9\u0644", "\u0642\u06CC\u0645\u062A", "\u0645\u0628\u0644\u063A", "\u062C\u0645\u0639"],
    category: ["\u062F\u0633\u062A\u0647 \u0628\u0646\u062F\u06CC", "\u062F\u0633\u062A\u0647\u200C\u0628\u0646\u062F\u06CC", "\u062F\u0633\u062A\u0647", "\u06AF\u0631\u0648\u0647", "\u06AF\u0631\u0648\u0647 \u062E\u0631\u06CC\u062F", "\u062F\u0633\u062A\u0647 \u062E\u0631\u06CC\u062F"],
    note: ["\u062A\u0648\u0636\u06CC\u062D\u0627\u062A", "\u062A\u0648\u0636\u06CC\u062D", "\u06CC\u0627\u062F\u062F\u0627\u0634\u062A", "\u0634\u0631\u062D"],
    date: ["\u062A\u0627\u0631\u06CC\u062E \u062E\u0631\u06CC\u062F", "\u062A\u0627\u0631\u06CC\u062E \u0634\u0645\u0633\u06CC", "\u062A\u0627\u0631\u06CC\u062E"],
    status: ["\u0648\u0636\u0639\u06CC\u062A", "\u0648\u0636\u0639\u06CC\u062A \u062E\u0631\u06CC\u062F", "\u0648\u0636\u0639\u06CC\u062A \u062A\u06A9\u0645\u06CC\u0644"]
  };
  var SOURCE_LABELS = {
    manual: "\u062F\u0633\u062A\u06CC",
    voice: "\u0635\u0648\u062A\u06CC",
    photo: "\u0639\u06A9\u0633",
    excel: "\u0627\u06A9\u0633\u0644",
    mixed: "\u062A\u0631\u06A9\u06CC\u0628\u06CC"
  };
  function parseNumberCell(value) {
    if (value == null || value === "") return 0;
    if (typeof value === "number") return Number.isFinite(value) ? value : 0;
    let s2 = toEnglishDigits(String(value).trim()).replace(/[,\s٬،]/g, "").replace(/[^\d.\-]/g, "");
    if (!s2 || s2 === "-" || s2 === ".") return 0;
    const n = parseFloat(s2);
    return Number.isFinite(n) ? n : 0;
  }
  function validGregorian(gy, gm, gd) {
    if (!(gy >= 1900 && gy <= 2200 && gm >= 1 && gm <= 12 && gd >= 1 && gd <= 31)) return false;
    const d = new Date(Date.UTC(gy, gm - 1, gd));
    return d.getUTCFullYear() === gy && d.getUTCMonth() === gm - 1 && d.getUTCDate() === gd;
  }
  function parseDateCell(value, fallback = todayISO()) {
    if (value == null || value === "") return fallback;
    if (value instanceof Date && !Number.isNaN(value.getTime())) {
      return isoFromParts(value.getFullYear(), value.getMonth() + 1, value.getDate());
    }
    if (typeof value === "number" && Number.isFinite(value)) {
      if (value > 2e4 && value < 8e4) {
        const ms = Math.round((value - 25569) * 86400 * 1e3);
        const d = new Date(ms);
        return isoFromParts(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
      }
      return fallback;
    }
    const raw = toEnglishDigits(String(value).trim()).replace(/[۰-۹]/g, (d) => String("\u06F0\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7\u06F8\u06F9".indexOf(d))).replace(/[.:]/g, "/").replace(/-/g, "/");
    const m = /^(\d{4})\/(\d{1,2})\/(\d{1,2})/.exec(raw);
    if (m) {
      const y = Number(m[1]);
      const mo = Number(m[2]);
      const d = Number(m[3]);
      if (y >= 1200 && y <= 1599) {
        if (mo >= 1 && mo <= 12 && d >= 1 && d <= jalaliMonthLength(y, mo)) return jalaliToIso(y, mo, d);
        return fallback;
      }
      if (validGregorian(y, mo, d)) return isoFromParts(y, mo, d);
      return fallback;
    }
    const compact = /^(\d{4})(\d{2})(\d{2})$/.exec(toEnglishDigits(String(value).trim()));
    if (compact) {
      const y = Number(compact[1]);
      const mo = Number(compact[2]);
      const d = Number(compact[3]);
      if (y >= 1200 && y <= 1599 && mo >= 1 && mo <= 12 && d >= 1 && d <= jalaliMonthLength(y, mo)) {
        return jalaliToIso(y, mo, d);
      }
      if (validGregorian(y, mo, d)) return isoFromParts(y, mo, d);
    }
    return fallback;
  }
  function cellText(v) {
    if (v == null) return "";
    if (typeof v === "number") {
      if (Number.isInteger(v)) return String(v);
      return String(v).replace(/\.0+$/, "");
    }
    return String(v).replace(/\u200c/g, " ").replace(/\s+/g, " ").trim();
  }
  function mapHeaders(headerRow) {
    const norm = headerRow.map(normHeader);
    const map = {};
    for (const [key, aliases] of Object.entries(HEADER_ALIASES)) {
      const aliasNorms = aliases.map(normHeader);
      let idx = -1;
      for (const a of aliasNorms) {
        idx = norm.findIndex((h) => h === a);
        if (idx >= 0) break;
      }
      if (idx < 0) {
        for (const a of aliasNorms) {
          idx = norm.findIndex((h) => h.startsWith(a + " ") || h.endsWith(" " + a));
          if (idx >= 0) break;
        }
      }
      map[key] = idx;
    }
    return map;
  }
  function normalizeStatus(raw, total) {
    const s2 = normalizeFa(String(raw || "")).toLowerCase();
    const wantsPending = /انتظار|ناتمام|ناقص|تکمیل نشده|pending/.test(s2);
    if (total <= 0) return "pending";
    if (wantsPending) return "pending";
    return "done";
  }
  function duplicateKey(name, unit, code) {
    const c = normalizeFa(String(code || "")).toLowerCase();
    if (!c) return "";
    return normalizeFa(String(name || "")).toLowerCase() + "|" + normalizeFa(String(unit || "")).toLowerCase() + "|" + c;
  }
  function parseImportRows(rows, existingPurchases = [], fallbackDate = todayISO()) {
    const X = getXLSX();
    void X;
    if (!Array.isArray(rows) || !rows.length) throw new Error("\u0641\u0627\u06CC\u0644 \u062E\u0627\u0644\u06CC \u0627\u0633\u062A \u06CC\u0627 \u062F\u0627\u062F\u0647\u200C\u0627\u06CC \u0646\u062F\u0627\u0631\u062F.");
    let headerRowIndex = -1;
    let columns = null;
    let bestScore = -1;
    for (let i = 0; i < Math.min(rows.length, 8); i += 1) {
      const r = Array.isArray(rows[i]) ? rows[i] : [];
      if (!r.some((c) => cellText(c) !== "")) continue;
      const map = mapHeaders(r);
      if (map.name < 0) continue;
      const score = Object.values(map).filter((v) => v >= 0).length;
      if (score > bestScore) {
        bestScore = score;
        headerRowIndex = i;
        columns = map;
      }
    }
    if (headerRowIndex < 0 || !columns || columns.name < 0) {
      throw new Error("\u0633\u062A\u0648\u0646 \xAB\u0646\u0627\u0645 \u062E\u0631\u06CC\u062F\xBB \u067E\u06CC\u062F\u0627 \u0646\u0634\u062F. \u0633\u0631\u0633\u062A\u0648\u0646\u200C\u0647\u0627\u06CC \u0641\u0627\u06CC\u0644 \u0631\u0627 \u0628\u0631\u0631\u0633\u06CC \u06A9\u0646\u06CC\u062F.");
    }
    const existingKeys = /* @__PURE__ */ new Set();
    for (const p of existingPurchases) {
      const k = duplicateKey(p.name, p.unit, p.requestCode);
      if (k) existingKeys.add(k);
    }
    const seenInFile = /* @__PURE__ */ new Set();
    const valid = [];
    const duplicates = [];
    let invalidCount = 0;
    let totalRows = 0;
    const getCell = (row, key) => {
      const idx = columns[key];
      if (idx == null || idx < 0) return "";
      return row[idx];
    };
    for (let ri = headerRowIndex + 1; ri < rows.length; ri += 1) {
      const row = Array.isArray(rows[ri]) ? rows[ri] : [];
      if (!row.some((c) => cellText(c) !== "")) continue;
      totalRows += 1;
      const name = cellText(getCell(row, "name"));
      if (!name) {
        invalidCount += 1;
        continue;
      }
      const unit = cellText(getCell(row, "unit"));
      const requestCode = cellText(getCell(row, "code"));
      const store = cellText(getCell(row, "store"));
      const taxId = toEnglishDigits(cellText(getCell(row, "taxId"))).replace(/[\s-]/g, "");
      const note = cellText(getCell(row, "note"));
      const category = cellText(getCell(row, "category"));
      let qty = parseNumberCell(getCell(row, "qty"));
      if (!(qty > 0)) qty = 1;
      let total = parseNumberCell(getCell(row, "total"));
      let unitPrice = parseNumberCell(getCell(row, "unitPrice"));
      if (!(total > 0) && unitPrice > 0) total = Math.round(unitPrice * qty);
      if (!(unitPrice > 0) && total > 0) unitPrice = Math.round(total / qty);
      if (total < 0) total = 0;
      if (unitPrice < 0) unitPrice = 0;
      const status = normalizeStatus(getCell(row, "status"), total);
      const date = parseDateCell(getCell(row, "date"), fallbackDate);
      const rec = {
        name,
        qty,
        unit,
        store,
        category,
        unitPrice,
        totalPrice: total,
        requestCode,
        taxId,
        note,
        date,
        status,
        source: "excel",
        photoCount: 0
      };
      const key = duplicateKey(name, unit, requestCode);
      const isDup = key && (existingKeys.has(key) || seenInFile.has(key));
      if (isDup) {
        duplicates.push(rec);
      } else {
        valid.push(rec);
        if (key) seenInFile.add(key);
      }
    }
    return { valid, duplicates, invalidCount, totalRows, headerRowIndex, columns };
  }
  function readWorkbookRows(arrayBuffer, fileName = "") {
    const X = getXLSX();
    let wb;
    const lower = String(fileName || "").toLowerCase();
    if (lower.endsWith(".csv")) {
      let text;
      try {
        text = new TextDecoder("utf-8", { fatal: true }).decode(arrayBuffer);
      } catch (e) {
        try {
          text = new TextDecoder("windows-1256").decode(arrayBuffer);
        } catch (e2) {
          text = new TextDecoder("utf-8").decode(arrayBuffer);
        }
      }
      text = text.replace(/^\uFEFF/, "");
      wb = X.read(text, { type: "string", raw: true });
    } else {
      wb = X.read(new Uint8Array(arrayBuffer), { type: "array" });
    }
    if (!wb.SheetNames || !wb.SheetNames.length) throw new Error("\u0634\u06CC\u062A\u06CC \u062F\u0631 \u0641\u0627\u06CC\u0644 \u0627\u06A9\u0633\u0644 \u067E\u06CC\u062F\u0627 \u0646\u0634\u062F.");
    const ws = wb.Sheets[wb.SheetNames[0]];
    return X.utils.sheet_to_json(ws, { header: 1, defval: "", raw: true, blankrows: false });
  }
  function appendHelpSheet(wb, lines) {
    const X = getXLSX();
    const ws = X.utils.aoa_to_sheet(lines);
    ws["!cols"] = [{ wch: 90 }];
    X.utils.book_append_sheet(wb, ws, "\u0631\u0627\u0647\u0646\u0645\u0627");
  }
  function exportExcel(purchases) {
    const X = getXLSX();
    const headers = [
      "\u0631\u062F\u06CC\u0641",
      "\u0646\u0627\u0645 \u062E\u0631\u06CC\u062F",
      "\u062F\u0633\u062A\u0647\u200C\u0628\u0646\u062F\u06CC",
      "\u062A\u0639\u062F\u0627\u062F",
      "\u0648\u0627\u062D\u062F",
      "\u0641\u0631\u0648\u0634\u06AF\u0627\u0647",
      "\u06A9\u062F \u0645\u0644\u06CC / \u0634\u0645\u0627\u0631\u0647 \u0627\u0642\u062A\u0635\u0627\u062F\u06CC",
      "\u0642\u06CC\u0645\u062A \u0648\u0627\u062D\u062F (\u062A\u0648\u0645\u0627\u0646)",
      "\u0642\u06CC\u0645\u062A \u06A9\u0644 \u062E\u0631\u06CC\u062F (\u062A\u0648\u0645\u0627\u0646)",
      "\u06A9\u062F \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u062E\u0631\u06CC\u062F",
      "\u062A\u0627\u0631\u06CC\u062E \u062E\u0631\u06CC\u062F (\u0634\u0645\u0633\u06CC)",
      "\u062A\u0627\u0631\u06CC\u062E \u0645\u06CC\u0644\u0627\u062F\u06CC",
      "\u062A\u0648\u0636\u06CC\u062D\u0627\u062A",
      "\u0648\u0636\u0639\u06CC\u062A",
      "\u062A\u0639\u062F\u0627\u062F \u0641\u0627\u06A9\u062A\u0648\u0631 \u0648 \u0641\u06CC\u0634",
      "\u0645\u0646\u0628\u0639 \u062B\u0628\u062A",
      "\u062A\u0627\u0631\u06CC\u062E \u062B\u0628\u062A"
    ];
    const sorted = [...purchases].sort((a, b) => {
      const d = String(a.date || "").localeCompare(String(b.date || ""));
      if (d !== 0) return d;
      return String(a.createdAt || "").localeCompare(String(b.createdAt || ""));
    });
    const rows = sorted.map((p, i) => [
      i + 1,
      p.name || "",
      p.category || "",
      Number(p.qty) || 0,
      p.unit || "",
      p.store || "",
      p.taxId || "",
      Number(p.unitPrice) || 0,
      Number(p.totalPrice) || 0,
      p.requestCode || "",
      p.date ? formatJalali(p.date, "short") : "",
      p.date || "",
      p.note || "",
      p.status === "pending" ? "\u062F\u0631 \u0627\u0646\u062A\u0638\u0627\u0631 \u062A\u06A9\u0645\u06CC\u0644" : "\u062A\u06A9\u0645\u06CC\u0644\u200C\u0634\u062F\u0647",
      Number(p.photoCount) || 0,
      SOURCE_LABELS[p.source] || "\u062F\u0633\u062A\u06CC",
      p.createdAt ? String(p.createdAt).replace("T", " ").slice(0, 16) : ""
    ]);
    const ws = X.utils.aoa_to_sheet([headers, ...rows]);
    ws["!cols"] = [
      { wch: 6 },
      { wch: 24 },
      { wch: 14 },
      { wch: 8 },
      { wch: 10 },
      { wch: 20 },
      { wch: 24 },
      { wch: 16 },
      { wch: 18 },
      { wch: 18 },
      { wch: 18 },
      { wch: 14 },
      { wch: 30 },
      { wch: 16 },
      { wch: 12 },
      { wch: 12 },
      { wch: 18 }
    ];
    ws["!autofilter"] = {
      ref: X.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(rows.length, 1), c: headers.length - 1 } })
    };
    const wb = X.utils.book_new();
    X.utils.book_append_sheet(wb, ws, "\u062E\u0631\u06CC\u062F\u0647\u0627");
    const out = X.write(wb, { bookType: "xlsx", type: "array" });
    return out instanceof ArrayBuffer ? out : new Uint8Array(out).buffer;
  }
  function buildImportTemplate() {
    const X = getXLSX();
    const headers = ["\u0646\u0627\u0645 \u062E\u0631\u06CC\u062F", "\u0648\u0627\u062D\u062F", "\u06A9\u062F \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u062E\u0631\u06CC\u062F", "\u062F\u0633\u062A\u0647\u200C\u0628\u0646\u062F\u06CC", "\u062A\u0639\u062F\u0627\u062F", "\u0641\u0631\u0648\u0634\u06AF\u0627\u0647", "\u06A9\u062F \u0645\u0644\u06CC / \u0634\u0645\u0627\u0631\u0647 \u0627\u0642\u062A\u0635\u0627\u062F\u06CC", "\u0642\u06CC\u0645\u062A \u0648\u0627\u062D\u062F", "\u0642\u06CC\u0645\u062A \u06A9\u0644 \u062E\u0631\u06CC\u062F", "\u062A\u0627\u0631\u06CC\u062E \u062E\u0631\u06CC\u062F", "\u062A\u0648\u0636\u06CC\u062D\u0627\u062A"];
    const ws = X.utils.aoa_to_sheet([headers]);
    ws["!cols"] = [
      { wch: 24 },
      { wch: 12 },
      { wch: 18 },
      { wch: 14 },
      { wch: 8 },
      { wch: 20 },
      { wch: 24 },
      { wch: 16 },
      { wch: 18 },
      { wch: 16 },
      { wch: 30 }
    ];
    const wb = X.utils.book_new();
    X.utils.book_append_sheet(wb, ws, "\u0648\u0631\u0648\u062F");
    appendHelpSheet(wb, [
      ["\u0631\u0627\u0647\u0646\u0645\u0627\u06CC \u0641\u0627\u06CC\u0644 \u0648\u0631\u0648\u062F \u0627\u06A9\u0633\u0644 - \u062A\u0646\u062E\u0648\u0627\u0647 \u0645\u0646"],
      [""],
      ["\u0633\u062A\u0648\u0646\u200C\u0647\u0627\u06CC \u0627\u0635\u0644\u06CC: \u0646\u0627\u0645 \u062E\u0631\u06CC\u062F\u060C \u0648\u0627\u062D\u062F\u060C \u06A9\u062F \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u062E\u0631\u06CC\u062F"],
      ["\u0633\u062A\u0648\u0646\u200C\u0647\u0627\u06CC \u0627\u062E\u062A\u06CC\u0627\u0631\u06CC: \u062F\u0633\u062A\u0647\u200C\u0628\u0646\u062F\u06CC\u060C \u062A\u0639\u062F\u0627\u062F\u060C \u0641\u0631\u0648\u0634\u06AF\u0627\u0647\u060C \u06A9\u062F \u0645\u0644\u06CC / \u0634\u0645\u0627\u0631\u0647 \u0627\u0642\u062A\u0635\u0627\u062F\u06CC\u060C \u0642\u06CC\u0645\u062A \u0648\u0627\u062D\u062F\u060C \u0642\u06CC\u0645\u062A \u06A9\u0644 \u062E\u0631\u06CC\u062F\u060C \u062A\u0627\u0631\u06CC\u062E \u062E\u0631\u06CC\u062F\u060C \u062A\u0648\u0636\u06CC\u062D\u0627\u062A"],
      [""],
      ["\u06F1) \u0627\u0637\u0644\u0627\u0639\u0627\u062A \u0631\u0627 \u062F\u0631 \u0634\u06CC\u062A \xAB\u0648\u0631\u0648\u062F\xBB \u0648 \u0632\u06CC\u0631 \u0647\u0645\u06CC\u0646 \u0633\u0631\u0633\u062A\u0648\u0646\u200C\u0647\u0627 \u0648\u0627\u0631\u062F \u06A9\u0646\u06CC\u062F."],
      ["\u06F2) \u0631\u062F\u06CC\u0641\u200C\u0647\u0627\u06CC\u06CC \u06A9\u0647 \u0642\u06CC\u0645\u062A \u06A9\u0644 \u062E\u0631\u06CC\u062F \u0622\u0646\u200C\u0647\u0627 \u062E\u0627\u0644\u06CC \u06CC\u0627 \u0635\u0641\u0631 \u0628\u0627\u0634\u062F\u060C \xAB\u062F\u0631 \u0627\u0646\u062A\u0638\u0627\u0631 \u062A\u06A9\u0645\u06CC\u0644\xBB \u062B\u0628\u062A \u0645\u06CC\u200C\u0634\u0648\u0646\u062F."],
      ["\u06F3) \u0628\u0639\u062F \u0627\u0632 \u062E\u0631\u06CC\u062F\u060C \u0628\u0627 \u0628\u0627\u0632 \u06A9\u0631\u062F\u0646 \u0647\u0631 \u0631\u062F\u06CC\u0641 \u062F\u0631 \u0628\u0631\u0646\u0627\u0645\u0647\u060C \u0641\u0631\u0648\u0634\u06AF\u0627\u0647\u060C \u0642\u06CC\u0645\u062A\u060C \u062A\u0627\u0631\u06CC\u062E \u0648 \u0639\u06A9\u0633 \u0631\u0627 \u0627\u0636\u0627\u0641\u0647 \u06A9\u0646\u06CC\u062F."],
      ["\u06F4) \u062A\u0627\u0631\u06CC\u062E \u062E\u0631\u06CC\u062F \u0631\u0627 \u0645\u06CC\u200C\u062A\u0648\u0627\u0646\u06CC\u062F \u0634\u0645\u0633\u06CC (\u0645\u062B\u0644 \u06F1\u06F4\u06F0\u06F5/\u06F0\u06F9/\u06F2\u06F4) \u06CC\u0627 \u0645\u06CC\u0644\u0627\u062F\u06CC (\u0645\u062B\u0644 2026-12-15) \u0648\u0627\u0631\u062F \u06A9\u0646\u06CC\u062F."],
      ["\u06F5) \u0627\u06AF\u0631 \u0642\u06CC\u0645\u062A \u0648\u0627\u062D\u062F \u0628\u062F\u0647\u06CC\u062F \u0648 \u0642\u06CC\u0645\u062A \u06A9\u0644 \u062E\u0627\u0644\u06CC \u0628\u0627\u0634\u062F\u060C \u0642\u06CC\u0645\u062A \u06A9\u0644 \u062E\u0648\u062F\u06A9\u0627\u0631 \u0645\u062D\u0627\u0633\u0628\u0647 \u0645\u06CC\u200C\u0634\u0648\u062F."],
      ["\u06F6) \u0631\u062F\u06CC\u0641\u200C\u0647\u0627\u06CC \u062A\u06A9\u0631\u0627\u0631\u06CC (\u0646\u0627\u0645 \u062E\u0631\u06CC\u062F + \u0648\u0627\u062D\u062F + \u06A9\u062F \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u062E\u0631\u06CC\u062F \u06CC\u06A9\u0633\u0627\u0646) \u0647\u0646\u06AF\u0627\u0645 \u0648\u0631\u0648\u062F \u0642\u0627\u0628\u0644 \u0631\u062F \u06A9\u0631\u062F\u0646 \u0647\u0633\u062A\u0646\u062F."],
      [""],
      ["\u0646\u0645\u0648\u0646\u0647 \u0631\u062F\u06CC\u0641 \u0628\u0631\u0627\u06CC \u062F\u0631\u06A9 \u0628\u0647\u062A\u0631 (\u0627\u06CC\u0646 \u0631\u062F\u06CC\u0641\u200C\u0647\u0627 \u0631\u0627 \u062F\u0631 \u0634\u06CC\u062A \xAB\u0648\u0631\u0648\u062F\xBB \u0648\u0627\u0631\u062F \u0646\u06A9\u0646\u06CC\u062F):"],
      ["\u0646\u0627\u0645 \u062E\u0631\u06CC\u062F", "\u0648\u0627\u062D\u062F", "\u06A9\u062F \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u062E\u0631\u06CC\u062F", "\u062F\u0633\u062A\u0647\u200C\u0628\u0646\u062F\u06CC", "\u062A\u0639\u062F\u0627\u062F", "\u0641\u0631\u0648\u0634\u06AF\u0627\u0647", "\u06A9\u062F \u0645\u0644\u06CC / \u0634\u0645\u0627\u0631\u0647 \u0627\u0642\u062A\u0635\u0627\u062F\u06CC", "\u0642\u06CC\u0645\u062A \u0648\u0627\u062D\u062F", "\u0642\u06CC\u0645\u062A \u06A9\u0644 \u062E\u0631\u06CC\u062F", "\u062A\u0627\u0631\u06CC\u062E \u062E\u0631\u06CC\u062F", "\u062A\u0648\u0636\u06CC\u062D\u0627\u062A"],
      ["\u0633\u06CC\u0628 \u062F\u0631\u062E\u062A\u06CC", "\u06A9\u06CC\u0644\u0648", "1234", "\u062E\u0648\u0631\u0627\u06A9\u06CC", "2", "\u0641\u0631\u0648\u0634\u06AF\u0627\u0647 \u0631\u0641\u0627\u0647", "1234567890", "25000", "50000", "\u06F1\u06F4\u06F0\u06F5/\u06F0\u06F9/\u06F2\u06F4", "\u062E\u0631\u06CC\u062F \u0647\u0641\u062A\u06AF\u06CC"],
      ["\u0634\u06CC\u0631", "\u0628\u0633\u062A\u0647", "1235", "\u062E\u0648\u0631\u0627\u06A9\u06CC", "", "", "", "", "", "", "\u0628\u0639\u062F \u0627\u0632 \u062E\u0631\u06CC\u062F \u062A\u06A9\u0645\u06CC\u0644 \u0634\u0648\u062F"]
    ]);
    const out = X.write(wb, { bookType: "xlsx", type: "array" });
    return out instanceof ArrayBuffer ? out : new Uint8Array(out).buffer;
  }

  // src/media.js
  init_dist();

  // node_modules/@capacitor/camera/dist/esm/index.js
  init_dist();

  // node_modules/@capacitor/camera/dist/esm/web.js
  init_dist();

  // node_modules/@capacitor/camera/dist/esm/definitions.js
  var CameraSource;
  (function(CameraSource2) {
    CameraSource2["Prompt"] = "PROMPT";
    CameraSource2["Camera"] = "CAMERA";
    CameraSource2["Photos"] = "PHOTOS";
  })(CameraSource || (CameraSource = {}));
  var CameraDirection;
  (function(CameraDirection2) {
    CameraDirection2["Rear"] = "REAR";
    CameraDirection2["Front"] = "FRONT";
  })(CameraDirection || (CameraDirection = {}));
  var CameraResultType;
  (function(CameraResultType2) {
    CameraResultType2["Uri"] = "uri";
    CameraResultType2["Base64"] = "base64";
    CameraResultType2["DataUrl"] = "dataUrl";
  })(CameraResultType || (CameraResultType = {}));
  var MediaType;
  (function(MediaType2) {
    MediaType2[MediaType2["Photo"] = 0] = "Photo";
    MediaType2[MediaType2["Video"] = 1] = "Video";
  })(MediaType || (MediaType = {}));
  var MediaTypeSelection;
  (function(MediaTypeSelection2) {
    MediaTypeSelection2[MediaTypeSelection2["Photo"] = 0] = "Photo";
    MediaTypeSelection2[MediaTypeSelection2["Video"] = 1] = "Video";
    MediaTypeSelection2[MediaTypeSelection2["All"] = 2] = "All";
  })(MediaTypeSelection || (MediaTypeSelection = {}));
  var EncodingType;
  (function(EncodingType2) {
    EncodingType2[EncodingType2["JPEG"] = 0] = "JPEG";
    EncodingType2[EncodingType2["PNG"] = 1] = "PNG";
  })(EncodingType || (EncodingType = {}));
  var CameraErrorCode;
  (function(CameraErrorCode2) {
    CameraErrorCode2["CameraPermissionDenied"] = "OS-PLUG-CAMR-0003";
    CameraErrorCode2["GalleryPermissionDenied"] = "OS-PLUG-CAMR-0005";
    CameraErrorCode2["NoCameraAvailable"] = "OS-PLUG-CAMR-0007";
    CameraErrorCode2["TakePhotoCancelled"] = "OS-PLUG-CAMR-0006";
    CameraErrorCode2["TakePhotoFailed"] = "OS-PLUG-CAMR-0010";
    CameraErrorCode2["TakePhotoInvalidArguments"] = "OS-PLUG-CAMR-0014";
    CameraErrorCode2["InvalidImageData"] = "OS-PLUG-CAMR-0008";
    CameraErrorCode2["EditPhotoFailed"] = "OS-PLUG-CAMR-0009";
    CameraErrorCode2["EditPhotoCancelled"] = "OS-PLUG-CAMR-0013";
    CameraErrorCode2["EditPhotoEmptyUri"] = "OS-PLUG-CAMR-0024";
    CameraErrorCode2["ImageNotFound"] = "OS-PLUG-CAMR-0011";
    CameraErrorCode2["ProcessImageFailed"] = "OS-PLUG-CAMR-0012";
    CameraErrorCode2["ChooseMediaFailed"] = "OS-PLUG-CAMR-0018";
    CameraErrorCode2["ChooseMediaCancelled"] = "OS-PLUG-CAMR-0020";
    CameraErrorCode2["MediaPathError"] = "OS-PLUG-CAMR-0021";
    CameraErrorCode2["FetchImageFromUriFailed"] = "OS-PLUG-CAMR-0028";
    CameraErrorCode2["RecordVideoFailed"] = "OS-PLUG-CAMR-0016";
    CameraErrorCode2["RecordVideoCancelled"] = "OS-PLUG-CAMR-0017";
    CameraErrorCode2["VideoNotFound"] = "OS-PLUG-CAMR-0025";
    CameraErrorCode2["PlayVideoFailed"] = "OS-PLUG-CAMR-0023";
    CameraErrorCode2["EncodeResultFailed"] = "OS-PLUG-CAMR-0019";
    CameraErrorCode2["FileNotFound"] = "OS-PLUG-CAMR-0027";
    CameraErrorCode2["InvalidArgument"] = "OS-PLUG-CAMR-0031";
    CameraErrorCode2["GeneralError"] = "OS-PLUG-CAMR-0026";
  })(CameraErrorCode || (CameraErrorCode = {}));

  // node_modules/@capacitor/camera/dist/esm/web.js
  var CameraWeb = class extends WebPlugin {
    async takePhoto(options) {
      return new Promise(async (resolve2, reject) => {
        if (options.webUseInput) {
          this.takePhotoCameraInputExperience(options, resolve2, reject);
        } else {
          this.takePhotoCameraExperience(options, resolve2, reject);
        }
      });
    }
    async recordVideo(_options) {
      throw this.unimplemented("recordVideo is not implemented on Web.");
    }
    async playVideo(_options) {
      throw this.unimplemented("playVideo is not implemented on Web.");
    }
    async chooseFromGallery(options) {
      return new Promise(async (resolve2, reject) => {
        this.galleryInputExperience(options, resolve2, reject);
      });
    }
    async editPhoto(_options) {
      throw this.unimplemented("editPhoto is not implemented on Web.");
    }
    async editURIPhoto(_options) {
      throw this.unimplemented("editURIPhoto is not implemented on Web.");
    }
    async getPhoto(options) {
      return new Promise(async (resolve2, reject) => {
        if (options.webUseInput || options.source === CameraSource.Photos) {
          this.fileInputExperience(options, resolve2, reject);
        } else if (options.source === CameraSource.Prompt) {
          let actionSheet = document.querySelector("pwa-action-sheet");
          if (!actionSheet) {
            actionSheet = document.createElement("pwa-action-sheet");
            document.body.appendChild(actionSheet);
          }
          actionSheet.header = options.promptLabelHeader || "Photo";
          actionSheet.cancelable = false;
          actionSheet.options = [
            { title: options.promptLabelPhoto || "From Photos" },
            { title: options.promptLabelPicture || "Take Picture" }
          ];
          actionSheet.addEventListener("onSelection", async (e) => {
            const selection = e.detail;
            if (selection === 0) {
              this.fileInputExperience(options, resolve2, reject);
            } else {
              this.cameraExperience(options, resolve2, reject);
            }
          });
        } else {
          this.cameraExperience(options, resolve2, reject);
        }
      });
    }
    async pickImages(_options) {
      return new Promise(async (resolve2, reject) => {
        this.multipleFileInputExperience(resolve2, reject);
      });
    }
    async cameraExperience(options, resolve2, reject) {
      await this._setupPWACameraModal(options.direction, (photo) => this._getCameraPhoto(photo, options), () => this.fileInputExperience(options, resolve2, reject), resolve2, reject);
    }
    fileInputExperience(options, resolve2, reject) {
      let input = document.querySelector("#_capacitor-camera-input");
      const cleanup = () => {
        var _a;
        (_a = input.parentNode) === null || _a === void 0 ? void 0 : _a.removeChild(input);
      };
      if (!input) {
        input = document.createElement("input");
        input.id = "_capacitor-camera-input";
        input.type = "file";
        input.hidden = true;
        document.body.appendChild(input);
        input.addEventListener("change", (_e) => {
          const file = input.files[0];
          let format = "jpeg";
          if (file.type === "image/png") {
            format = "png";
          } else if (file.type === "image/gif") {
            format = "gif";
          }
          if (options.resultType === "dataUrl" || options.resultType === "base64") {
            const reader = new FileReader();
            reader.addEventListener("load", () => {
              if (options.resultType === "dataUrl") {
                resolve2({
                  dataUrl: reader.result,
                  format
                });
              } else if (options.resultType === "base64") {
                const b64 = reader.result.split(",")[1];
                resolve2({
                  base64String: b64,
                  format
                });
              }
              cleanup();
            });
            reader.readAsDataURL(file);
          } else {
            resolve2({
              webPath: URL.createObjectURL(file),
              format
            });
            cleanup();
          }
        });
        input.addEventListener("cancel", (_e) => {
          reject(new CapacitorException("User cancelled photos app"));
          cleanup();
        });
      }
      input.accept = "image/*";
      input.capture = true;
      if (options.source === CameraSource.Photos || options.source === CameraSource.Prompt) {
        input.removeAttribute("capture");
      } else if (options.direction === CameraDirection.Front) {
        input.capture = "user";
      } else if (options.direction === CameraDirection.Rear) {
        input.capture = "environment";
      }
      input.click();
    }
    multipleFileInputExperience(resolve2, reject) {
      let input = document.querySelector("#_capacitor-camera-input-multiple");
      const cleanup = () => {
        var _a;
        (_a = input.parentNode) === null || _a === void 0 ? void 0 : _a.removeChild(input);
      };
      if (!input) {
        input = document.createElement("input");
        input.id = "_capacitor-camera-input-multiple";
        input.type = "file";
        input.hidden = true;
        input.multiple = true;
        document.body.appendChild(input);
        input.addEventListener("change", (_e) => {
          const photos = [];
          for (let i = 0; i < input.files.length; i++) {
            const file = input.files[i];
            let format = "jpeg";
            if (file.type === "image/png") {
              format = "png";
            } else if (file.type === "image/gif") {
              format = "gif";
            }
            photos.push({
              webPath: URL.createObjectURL(file),
              format
            });
          }
          resolve2({ photos });
          cleanup();
        });
        input.addEventListener("cancel", (_e) => {
          reject(new CapacitorException("User cancelled photos app"));
          cleanup();
        });
      }
      input.accept = "image/*";
      input.click();
    }
    _getCameraPhoto(photo, options) {
      return new Promise((resolve2, reject) => {
        const reader = new FileReader();
        const format = this._getFileFormat(photo);
        if (options.resultType === "uri") {
          resolve2({
            webPath: URL.createObjectURL(photo),
            format,
            saved: false
          });
        } else {
          reader.readAsDataURL(photo);
          reader.onloadend = () => {
            const r = reader.result;
            if (options.resultType === "dataUrl") {
              resolve2({
                dataUrl: r,
                format,
                saved: false
              });
            } else {
              resolve2({
                base64String: r.split(",")[1],
                format,
                saved: false
              });
            }
          };
          reader.onerror = (e) => {
            reject(e);
          };
        }
      });
    }
    async takePhotoCameraExperience(options, resolve2, reject) {
      await this._setupPWACameraModal(options.cameraDirection, (photo) => {
        var _a;
        return this._buildPhotoMediaResult(photo, (_a = options.includeMetadata) !== null && _a !== void 0 ? _a : false);
      }, () => this.takePhotoCameraInputExperience(options, resolve2, reject), resolve2, reject);
    }
    takePhotoCameraInputExperience(options, resolve2, reject) {
      const input = this._createFileInput("_capacitor-camera-input-takephoto");
      const cleanup = () => {
        var _a;
        (_a = input.parentNode) === null || _a === void 0 ? void 0 : _a.removeChild(input);
      };
      input.onchange = async (_e) => {
        var _a;
        if (!this._validateFileInput(input, reject, cleanup)) {
          return;
        }
        const file = input.files[0];
        resolve2(await this._buildPhotoMediaResult(file, (_a = options.includeMetadata) !== null && _a !== void 0 ? _a : false));
        cleanup();
      };
      input.oncancel = () => {
        reject(new CapacitorException("User cancelled photos app"));
        cleanup();
      };
      input.accept = "image/*";
      if (options.cameraDirection === CameraDirection.Front) {
        input.capture = "user";
      } else {
        input.capture = "environment";
      }
      input.click();
    }
    galleryInputExperience(options, resolve2, reject) {
      var _a, _b;
      const input = this._createFileInput("_capacitor-camera-input-gallery");
      input.multiple = (_a = options.allowMultipleSelection) !== null && _a !== void 0 ? _a : false;
      const cleanup = () => {
        var _a2;
        (_a2 = input.parentNode) === null || _a2 === void 0 ? void 0 : _a2.removeChild(input);
      };
      input.onchange = async (_e) => {
        var _a2;
        if (!this._validateFileInput(input, reject, cleanup)) {
          return;
        }
        const results = [];
        for (let i = 0; i < input.files.length; i++) {
          const file = input.files[i];
          if (file.type.startsWith("image/")) {
            results.push(await this._buildPhotoMediaResult(file, (_a2 = options.includeMetadata) !== null && _a2 !== void 0 ? _a2 : false));
          } else if (file.type.startsWith("video/")) {
            const format = this._getFileFormat(file);
            let thumbnail;
            let resolution;
            let duration;
            try {
              const videoInfo = await this._getVideoMetadata(file);
              thumbnail = videoInfo.thumbnail;
              if (options.includeMetadata) {
                resolution = videoInfo.resolution;
                duration = videoInfo.duration;
              }
            } catch (e) {
              console.warn("Failed to get video metadata:", e);
            }
            const result = {
              type: MediaType.Video,
              thumbnail,
              webPath: URL.createObjectURL(file),
              saved: false
            };
            if (options.includeMetadata) {
              result.metadata = {
                format,
                resolution,
                size: file.size,
                creationDate: new Date(file.lastModified).toISOString(),
                duration
              };
            }
            results.push(result);
          }
        }
        resolve2({ results });
        cleanup();
      };
      input.oncancel = () => {
        reject(new CapacitorException("User cancelled photos app"));
        cleanup();
      };
      const mediaType = (_b = options.mediaType) !== null && _b !== void 0 ? _b : MediaTypeSelection.Photo;
      if (mediaType === MediaTypeSelection.Photo) {
        input.accept = "image/*";
      } else if (mediaType === MediaTypeSelection.Video) {
        input.accept = "video/*";
      } else {
        input.accept = "image/*,video/*";
      }
      input.click();
    }
    _getFileFormat(file) {
      if (file.type === "image/png") {
        return "png";
      } else if (file.type === "image/gif") {
        return "gif";
      } else if (file.type.startsWith("video/")) {
        return file.type.split("/")[1];
      } else if (file.type.startsWith("image/")) {
        return "jpeg";
      }
      return file.type.split("/")[1] || "jpeg";
    }
    async _buildPhotoMediaResult(file, includeMetadata) {
      const format = this._getFileFormat(file);
      const thumbnail = await this._getBase64FromFile(file);
      const result = {
        type: MediaType.Photo,
        thumbnail,
        webPath: URL.createObjectURL(file),
        saved: false
      };
      if (includeMetadata) {
        const resolution = await this._getImageResolution(file);
        result.metadata = {
          format,
          resolution,
          size: file.size,
          creationDate: "lastModified" in file ? new Date(file.lastModified).toISOString() : (/* @__PURE__ */ new Date()).toISOString()
        };
      }
      return result;
    }
    _validateFileInput(input, reject, cleanup) {
      if (!input.files || input.files.length === 0) {
        const message = input.multiple ? "No files selected" : "No file selected";
        reject(new CapacitorException(message));
        cleanup();
        return false;
      }
      return true;
    }
    async _setupPWACameraModal(cameraDirection, onPhotoCallback, fallbackCallback, resolve2, reject) {
      if (customElements.get("pwa-camera-modal")) {
        const cameraModal = document.createElement("pwa-camera-modal");
        cameraModal.facingMode = cameraDirection === CameraDirection.Front ? "user" : "environment";
        document.body.appendChild(cameraModal);
        try {
          await cameraModal.componentOnReady();
          cameraModal.addEventListener("onPhoto", async (e) => {
            const photo = e.detail;
            if (photo === null) {
              reject(new CapacitorException("User cancelled photos app"));
            } else if (photo instanceof Error) {
              reject(photo);
            } else {
              resolve2(await onPhotoCallback(photo));
            }
            cameraModal.dismiss();
            document.body.removeChild(cameraModal);
          });
          cameraModal.present();
        } catch (_a) {
          fallbackCallback();
        }
      } else {
        console.error(`Unable to load PWA Element 'pwa-camera-modal'. See the docs: https://capacitorjs.com/docs/web/pwa-elements.`);
        fallbackCallback();
      }
    }
    _createFileInput(id) {
      let input = document.querySelector(`#${id}`);
      if (!input) {
        input = document.createElement("input");
        input.id = id;
        input.type = "file";
        input.hidden = true;
        document.body.appendChild(input);
      }
      return input;
    }
    async _getImageResolution(image) {
      try {
        const bitmap = await createImageBitmap(image);
        const resolution = `${bitmap.width}x${bitmap.height}`;
        bitmap.close();
        return resolution;
      } catch (e) {
        console.warn("Failed to get image resolution:", e);
        return void 0;
      }
    }
    _getBase64FromFile(file) {
      return new Promise((resolve2, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = reader.result;
          const base64 = dataUrl.split(",")[1];
          resolve2(base64);
        };
        reader.onerror = (e) => {
          reject(e);
        };
        reader.readAsDataURL(file);
      });
    }
    _getVideoMetadata(videoFile) {
      return new Promise((resolve2) => {
        const video = document.createElement("video");
        video.preload = "metadata";
        video.muted = true;
        video.onloadedmetadata = () => {
          const seekTime = Math.min(1, video.duration * 0.1);
          video.currentTime = seekTime;
        };
        video.onseeked = () => {
          const result = {
            resolution: `${video.videoWidth}x${video.videoHeight}`,
            duration: video.duration
          };
          try {
            const canvas = document.createElement("canvas");
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext("2d");
            if (ctx) {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              result.thumbnail = canvas.toDataURL("image/jpeg", 0.8).split(",")[1];
            }
          } catch (e) {
            console.warn("Failed to generate video thumbnail:", e);
          }
          URL.revokeObjectURL(video.src);
          resolve2(result);
        };
        video.onerror = () => {
          URL.revokeObjectURL(video.src);
          resolve2({});
        };
        video.src = URL.createObjectURL(videoFile);
      });
    }
    async checkPermissions() {
      if (typeof navigator === "undefined" || !navigator.permissions) {
        throw this.unavailable("Permissions API not available in this browser");
      }
      try {
        const permission = await window.navigator.permissions.query({
          name: "camera"
        });
        return {
          camera: permission.state,
          photos: "granted"
        };
      } catch (_a) {
        throw this.unavailable("Camera permissions are not available in this browser");
      }
    }
    async requestPermissions() {
      throw this.unimplemented("Not implemented on web.");
    }
    async pickLimitedLibraryPhotos() {
      throw this.unavailable("Not implemented on web.");
    }
    async getLimitedLibraryPhotos() {
      throw this.unavailable("Not implemented on web.");
    }
  };
  var Camera = new CameraWeb();

  // node_modules/@capacitor/camera/dist/esm/index.js
  var Camera2 = registerPlugin("Camera", {
    web: () => new CameraWeb()
  });

  // node_modules/@capacitor/filesystem/dist/esm/index.js
  init_dist();

  // node_modules/@capacitor/synapse/dist/synapse.mjs
  function s(t) {
    t.CapacitorUtils.Synapse = new Proxy(
      {},
      {
        get(e, n) {
          return new Proxy({}, {
            get(w, o) {
              return (c, p, r) => {
                const i = t.Capacitor.Plugins[n];
                if (i === void 0) {
                  r(new Error(`Capacitor plugin ${n} not found`));
                  return;
                }
                if (typeof i[o] != "function") {
                  r(new Error(`Method ${o} not found in Capacitor plugin ${n}`));
                  return;
                }
                (async () => {
                  try {
                    const a = await i[o](c);
                    p(a);
                  } catch (a) {
                    r(a);
                  }
                })();
              };
            }
          });
        }
      }
    );
  }
  function u(t) {
    t.CapacitorUtils.Synapse = new Proxy(
      {},
      {
        get(e, n) {
          return t.cordova.plugins[n];
        }
      }
    );
  }
  function f(t = false) {
    typeof window > "u" || (window.CapacitorUtils = window.CapacitorUtils || {}, window.Capacitor !== void 0 && !t ? s(window) : window.cordova !== void 0 && u(window));
  }

  // node_modules/@capacitor/filesystem/dist/esm/index.js
  init_definitions();
  var Filesystem = registerPlugin("Filesystem", {
    web: () => Promise.resolve().then(() => (init_web(), web_exports)).then((m) => new m.FilesystemWeb())
  });
  f();

  // node_modules/@capacitor/share/dist/esm/index.js
  init_dist();
  var Share = registerPlugin("Share", {
    web: () => Promise.resolve().then(() => (init_web2(), web_exports2)).then((m) => new m.ShareWeb())
  });

  // src/media.js
  function isNativePlatform() {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
  }
  function isCancelError(err) {
    const m = String(err && err.message ? err.message : err || "").toLowerCase();
    return m.includes("cancel");
  }
  function blobToDataURL(blob) {
    return new Promise((resolve2, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve2(String(fr.result || ""));
      fr.onerror = () => reject(fr.error || new Error("\u062E\u0637\u0627 \u062F\u0631 \u062E\u0648\u0627\u0646\u062F\u0646 \u0641\u0627\u06CC\u0644"));
      fr.readAsDataURL(blob);
    });
  }
  async function blobToBase64(blob) {
    const dataUrl = await blobToDataURL(blob);
    return dataUrl.slice(dataUrl.indexOf(",") + 1);
  }
  function dataURLToBlob(dataUrl) {
    const s2 = String(dataUrl || "");
    const comma = s2.indexOf(",");
    const head = comma >= 0 ? s2.slice(0, comma) : "";
    const mime = /data:([^;]+)/.exec(head);
    const bin = atob(comma >= 0 ? s2.slice(comma + 1) : s2);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime ? mime[1] : "image/jpeg" });
  }
  async function loadBitmap(blob) {
    if (typeof createImageBitmap === "function") {
      try {
        const bmp = await createImageBitmap(blob);
        return { src: bmp, w: bmp.width, h: bmp.height, close: () => {
          try {
            bmp.close();
          } catch (e) {
          }
        } };
      } catch (e) {
      }
    }
    return new Promise((resolve2, reject) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => resolve2({ src: img, w: img.naturalWidth, h: img.naturalHeight, close: () => URL.revokeObjectURL(url) });
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("\u062E\u0648\u0627\u0646\u062F\u0646 \u0639\u06A9\u0633 \u0645\u0645\u06A9\u0646 \u0646\u0634\u062F"));
      };
      img.src = url;
    });
  }
  async function compressImage(blob, maxDim = 1600, quality = 0.78) {
    if (!blob || !blob.size) return blob;
    const loaded = await loadBitmap(blob);
    try {
      const { w, h } = loaded;
      if (!w || !h) return blob;
      const scale = Math.min(1, maxDim / Math.max(w, h));
      const tw = Math.max(1, Math.round(w * scale));
      const th = Math.max(1, Math.round(h * scale));
      if (blob.type === "image/jpeg" && blob.size <= 350 * 1024 && scale === 1) return blob;
      const canvas = document.createElement("canvas");
      canvas.width = tw;
      canvas.height = th;
      const ctx = canvas.getContext("2d");
      if (!ctx) return blob;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, tw, th);
      ctx.drawImage(loaded.src, 0, 0, tw, th);
      const out = await new Promise((resolve2) => {
        canvas.toBlob((res) => resolve2(res), "image/jpeg", quality);
      });
      return out || blob;
    } finally {
      loaded.close();
    }
  }
  async function pickNativePhotos(source) {
    if (source === "camera") {
      const photo = await Camera2.getPhoto({
        quality: 82,
        width: 1600,
        correctOrientation: true,
        source: CameraSource.Camera,
        resultType: CameraResultType.DataUrl,
        saveToGallery: false
      });
      if (!photo || !photo.dataUrl) return [];
      const res = await fetch(photo.dataUrl);
      return [await res.blob()];
    }
    const result = await Camera2.pickImages({ quality: 82, width: 1600, limit: 0 });
    const blobs = [];
    for (const photo of result.photos || []) {
      try {
        const res = await fetch(photo.webPath);
        blobs.push(await res.blob());
      } catch (e) {
        console.warn("read photo failed", e);
      }
    }
    return blobs;
  }
  async function saveBlobFile(blob, fileName, mime = blob.type || "application/octet-stream") {
    if (isNativePlatform()) {
      const base64 = await blobToBase64(blob);
      const written = await Filesystem.writeFile({
        path: fileName,
        data: base64,
        directory: Directory.Cache,
        recursive: true
      });
      await Share.share({
        title: fileName,
        text: fileName,
        url: written.uri,
        dialogTitle: "\u0630\u062E\u06CC\u0631\u0647 \u06CC\u0627 \u0627\u0631\u0633\u0627\u0644 \u0641\u0627\u06CC\u0644"
      });
      return { shared: true, uri: written.uri };
    }
    const url = URL.createObjectURL(new Blob([blob], { type: mime }));
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4e3);
    return { downloaded: true };
  }

  // src/speech.js
  init_dist();
  var OfflineSpeech = registerPlugin("OfflineSpeech");
  var handlers = {};
  var attached = false;
  function isSpeechSupported() {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
  }
  async function attach() {
    if (attached || !isSpeechSupported()) return;
    attached = true;
    await OfflineSpeech.addListener("partial", (e) => {
      if (handlers.onPartial) handlers.onPartial(String(e && e.text || ""));
    });
    await OfflineSpeech.addListener("result", (e) => {
      if (handlers.onResult) handlers.onResult(String(e && e.text || ""));
    });
    await OfflineSpeech.addListener("error", (e) => {
      if (handlers.onError) handlers.onError(String(e && e.message || "\u062E\u0637\u0627\u06CC \u062A\u0634\u062E\u06CC\u0635 \u06AF\u0641\u062A\u0627\u0631"));
    });
  }
  function setSpeechHandlers(h) {
    handlers = h || {};
    if (isSpeechSupported()) attach().catch((err) => console.warn("speech listener", err));
  }
  async function prepareSpeech() {
    if (!isSpeechSupported()) throw new Error("\u062B\u0628\u062A \u0635\u0648\u062A\u06CC \u0622\u0641\u0644\u0627\u06CC\u0646 \u0641\u0642\u0637 \u062F\u0631 \u0646\u0633\u062E\u0647 \u0627\u0646\u062F\u0631\u0648\u06CC\u062F \u0641\u0639\u0627\u0644 \u0627\u0633\u062A.");
    await attach();
    await OfflineSpeech.prepare();
  }
  async function startSpeech() {
    if (!isSpeechSupported()) throw new Error("\u062B\u0628\u062A \u0635\u0648\u062A\u06CC \u0622\u0641\u0644\u0627\u06CC\u0646 \u0641\u0642\u0637 \u062F\u0631 \u0646\u0633\u062E\u0647 \u0627\u0646\u062F\u0631\u0648\u06CC\u062F \u0641\u0639\u0627\u0644 \u0627\u0633\u062A.");
    await attach();
    await OfflineSpeech.start();
  }
  async function stopSpeech() {
    if (!isSpeechSupported()) return;
    await OfflineSpeech.stop();
  }

  // src/ocr.js
  init_dist();

  // src/receipt.js
  var RLM_RE = /[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g;
  var NUMBER_RE = /(?<![\d])(?:\d{1,3}(?:[,\u066c\u060c.\u066b]\d{3})+(?:[.,]\d{1,2})?|\d{1,3}(?:[ \u00a0]\d{3}){1,}(?:[.,]\d{1,2})?|\d{4,15}(?:[.,]\d{1,2})?|\d{1,3})(?![\d])/g;
  var CURRENCY_RE = /(?:ریال|IRR|RLS|Rials?|تومان|تومن|IRT|Toman)/i;
  var RIAL_RE = /^(?:ریال|IRR|RLS|Rials?)$/i;
  var ID_BEFORE_RE = /(?:شماره|کد|تلفن|موبایل|ترمینال|مرجع|پیگیری|درخواست|سفارش|صندوق|شناسه|اقتصادی|پستی|ملی|حساب|سریال|مشتری)(?:\s+[^\d:：]{1,14})?\s*[:：\-–]?\s*$/;
  var AMOUNT_BEFORE_RE = /(?:مبلغ|جمع|قابل\s+پرداخت|بدهی|پرداختی|نقدی|مانده)\s*(?:[^\d:：]{0,12})\s*[:：\-–]?\s*$/;
  var KEYWORD_GROUPS = [
    {
      re: /(?:مبلغ\s+قابل\s+پرداخت|قابل\s+پرداخت|مبلغ\s+نهایی|جمع\s+نهایی|مبلغ\s+پرداختی|پرداختی\s+نهایی)/g,
      score: 140
    },
    {
      re: /(?:جمع\s+کل|مبلغ\s+کل|مبلغ\s+فاکتور|جمع\s+فاکتور|مجموع\s+کل|جمع\s+خرید|مبلغ\s+خرید)/g,
      score: 120
    },
    {
      re: /(?:مبلغ\s+بدهی|بدهی|مانده\s+حساب)/g,
      score: 100
    },
    {
      re: /(?:^|\s)(جمع)(?=\s|:|$)/g,
      score: 60,
      group: 1
    },
    {
      re: /(?:مبلغ|نقدی|کارت|تراکنش|پرداخت|خرید|افزایش\s+موجودی)/g,
      score: 40
    }
  ];
  var DOC_TITLES_RE = /^(?:فاکتور(?:\s+فروش|\s+خرید|\s+الکترونیکی|\s+رسمی|\s+ساده)?|صورت\s*حساب(?:\s+فروش)?|صورتحساب(?:\s+فروش)?|رسید(?:\s+خرید|\s+فروش|\s+بانکی|\s+فروشگاهی)?|فیش(?:\s+خرید)?|قبض|invoice(?:\s+receipt)?|receipt|خرید)$/i;
  var STORE_WORD_RE = /(?:فروشگاه|هایپر|سوپرمارکت|مغازه|بازار|رستوران|داروخانه|نانوایی|قصابی|شرکت|پخش|نمایندگی|شعبه|فروشنده)/;
  var STORE_COLON_RE = /^((?:نام\s+)?(?:فروشگاه(?:\s+زنجیره[‌ ]ای)?|فروشنده|هایپر(?:\s*مارکت)?|سوپرمارکت|مغازه|بازار|شرکت|رستوران|داروخانه|نانوایی|قصابی|نمایندگی|پخش|شعبه))\s*[:：\-–]\s*(.+)$/u;
  var STORE_SPACE_RE = /^((?:نام\s+)?(?:فروشگاه(?:\s+زنجیره[‌ ]ای)?|فروشنده|هایپر(?:\s*مارکت)?|سوپرمارکت|مغازه|بازار|شرکت|رستوران|داروخانه|نانوایی|قصابی|نمایندگی|پخش|شعبه))\s+(.+)$/u;
  var STORE_GENERIC_RE = /^(?:فروشگاه|فروشنده|شرکت|مغازه|بازار|هایپر|سوپرمارکت|نام\s+فروشگاه|نام\s+فروشنده)$/;
  var STORE_BAD_RE = /(?:تومان|تومن|ریال|IRR|IRT|تخفیف|مالیات|جمع|مبلغ|قیمت|فاکتور|رسید|فیش|تاریخ|ساعت|تلفن|آدرس|خیابان|بلوار|کوچه|پلاک|طبقه|واحد|کدپستی|شناسه|اقتصادی|وبسایت|www\.|@|اینستاگرام|تلگرام|شماره)/i;
  var STORE_HEADER_BAD_START_RE = /^(?:تاریخ|شماره|کد|تلفن|موبایل|آدرس|خریدار|مشتری|کد\s*اقتصادی|شناسه|مالیات|جمع|مبلغ|قیمت|تفکیک|توضیحات|شعبه|صندوق|تعداد|ردیف|شرح|کالا|اقلام|جزئیات|مشخصات|ساعت|پیگیری|مرجع|حساب|کارت|نقدی|تخفیف|عوارض|کرایه|اجرت|مشتری\s+گرامی|خریدار\s+گرامی|به\s+نام\s+خدا|بسم\s+الله|بسمه\s+تعالی)/;
  var MONTHS2 = [];
  for (let m = 1; m <= 12; m += 1) MONTHS2.push({ name: jalaliMonthName(m), idx: m });
  function cleanLine(line) {
    return String(line || "").replace(RLM_RE, " ").replace(/[يى]/g, "\u06CC").replace(/ك/g, "\u06A9").replace(/[\u00a0\t]/g, " ").replace(/[ ]{2,}/g, " ").trim();
  }
  function normalizeLines(raw) {
    let s2 = toEnglishDigits(String(raw || ""));
    s2 = s2.replace(RLM_RE, " ").replace(/[يى]/g, "\u06CC").replace(/ك/g, "\u06A9").replace(/\u00a0/g, " ").replace(/(?<=\d)[Oo](?=\d)/g, "0").replace(/(?<=\d)[lI|](?=\d)/g, "1");
    return s2.split(/\r?\n/).map(cleanLine).filter(Boolean);
  }
  function maskNonAmount(line) {
    const mask = (m) => " ".repeat(m.length);
    return line.replace(/(?<!\d)\d{1,4}\s*[\/\-.]\s*\d{1,2}\s*[\/\-.]\s*\d{1,4}(?!\d)/g, mask).replace(/(?<!\d)\d{1,2}:\d{2}(?::\d{2})?(?!\d)/g, mask).replace(/(?:\+?98|0)\s?9\d{2}[\s-]?\d{3}[\s-]?\d{4}/g, mask).replace(/(?<!\d)(?:\d{4}[\s-]?){3}\d{4}(?!\d)/g, mask).replace(/(?<!\d)\d{16}(?!\d)/g, mask);
  }
  function parseAmountToken(raw) {
    let s2 = String(raw).replace(/[\u00a0 ]/g, "");
    let dec = "";
    const m = /^(.*?)[.,](\d{1,2})$/.exec(s2);
    if (m && /\d/.test(m[1])) {
      dec = m[2];
      s2 = m[1];
    }
    s2 = s2.replace(/[,\u066c\u060c\u066b.]/g, "");
    if (!s2) return null;
    const val = Number(s2 + (dec ? "." + dec : ""));
    return Number.isFinite(val) ? val : null;
  }
  function hasGroupSeparator(raw) {
    return /[,\u066c\u060c.\u066b \u00a0]/.test(String(raw));
  }
  function detectCurrency(line, cand) {
    const after = line.slice(cand.end, cand.end + 18);
    const before = line.slice(Math.max(0, cand.start - 18), cand.start);
    const mAfter = CURRENCY_RE.exec(after);
    const mBefore = CURRENCY_RE.exec(before);
    const word = mAfter ? mAfter[0] : mBefore ? mBefore[0] : "";
    if (!word) return { unit: "", word: "", factor: 1 };
    if (RIAL_RE.test(word)) return { unit: "rial", word, factor: 0.1 };
    return { unit: "toman", word, factor: 1 };
  }
  function isIdBefore(line, cand) {
    const before = line.slice(Math.max(0, cand.start - 34), cand.start);
    if (!ID_BEFORE_RE.test(before)) return false;
    if (AMOUNT_BEFORE_RE.test(before)) return false;
    return true;
  }
  function isYearLike(cand) {
    if (!Number.isInteger(cand.value) || hasGroupSeparator(cand.raw)) return false;
    return cand.value >= 1300 && cand.value <= 1500 || cand.value >= 2e3 && cand.value <= 2100;
  }
  function findAmounts(line, displayLine) {
    const out = [];
    const text = maskNonAmount(line);
    NUMBER_RE.lastIndex = 0;
    let m;
    while ((m = NUMBER_RE.exec(text)) !== null) {
      const raw = m[0];
      const value = parseAmountToken(raw);
      if (!(value > 0)) continue;
      const cand = { raw, value, start: m.index, end: m.index + raw.length, line: displayLine };
      const currency = detectCurrency(displayLine, cand);
      cand.currency = currency;
      if (isIdBefore(displayLine, cand)) continue;
      out.push(cand);
    }
    return out;
  }
  function isValueOnlyLine(line) {
    return /^[\d\s,،٬.\-+/]+(?:تومان|تومن|ریال|IRR|IRT|Tomans?)?\s*$/i.test(line.trim());
  }
  function extractAmount(lines) {
    let best = null;
    for (let li = 0; li < lines.length; li += 1) {
      const line = lines[li];
      const cands = findAmounts(line, line);
      for (const group of KEYWORD_GROUPS) {
        group.re.lastIndex = 0;
        let m;
        while ((m = group.re.exec(line)) !== null) {
          const label = group.group ? (m[group.group] || "").trim() : m[0].trim().replace(/\s+/g, " ");
          const kwStart = m.index;
          const kwEnd = m.index + m[0].length;
          const valid = cands.filter((c2) => c2.value >= 100 && c2.value <= 1e12);
          let pick = null;
          let pickLine = line;
          let usedNextLine = false;
          const after = valid.filter((c2) => c2.start >= kwEnd).sort((a, b) => a.start - b.start);
          if (after.length) pick = after[0];
          if (!pick) {
            const before = valid.filter((c2) => c2.end <= kwStart).sort((a, b) => b.end - a.end);
            if (before.length) pick = before[0];
          }
          if (!pick) {
            for (let k = li + 1; k < Math.min(lines.length, li + 3); k += 1) {
              const t = lines[k].trim();
              if (!t) continue;
              if (isValueOnlyLine(t)) {
                const nc = findAmounts(lines[k], lines[k]).filter((c2) => c2.value >= 100 && c2.value <= 1e12);
                if (nc.length) {
                  pick = nc[0];
                  pickLine = lines[k];
                  usedNextLine = true;
                }
              }
              break;
            }
          }
          if (!pick) continue;
          if (isYearLike(pick) && !pick.currency.unit && /(?:^|\s)تاریخ(?:\s|:|$)/.test(line)) continue;
          let score = group.score;
          if (pick.currency.unit) score += 20;
          if (hasGroupSeparator(pick.raw)) score += 5;
          if (usedNextLine) score -= 15;
          score += Math.min(li, 60) * 0.05;
          if (!best || score >= best.score) {
            best = { score, pick, pickLine, keyword: label, usedNextLine };
          }
        }
      }
    }
    if (!best) {
      let fallback = null;
      for (let li = 0; li < lines.length; li += 1) {
        const line = lines[li];
        const cands = findAmounts(line, line);
        for (const c2 of cands) {
          if (c2.value < 1e3 || c2.value > 1e12) continue;
          if (isYearLike(c2)) continue;
          if (c2.currency.unit === "" && c2.raw.length >= 10) continue;
          const tomanValue = c2.value * c2.currency.factor;
          const score = tomanValue + (c2.currency.unit ? 0.5 : 0) + li * 1e-3;
          if (!fallback || score >= fallback.score) fallback = { score, pick: c2, pickLine: line };
        }
      }
      if (fallback) best = { ...fallback, keyword: "\u0628\u0632\u0631\u06AF\u200C\u062A\u0631\u06CC\u0646 \u0645\u0628\u0644\u063A" };
    }
    if (!best) {
      return { total: 0, originalAmount: 0, originalCurrency: "", rialConverted: false, amountLabel: "" };
    }
    const c = best.pick;
    const unit = c.currency.unit;
    const rialConverted = unit === "rial";
    const total = Math.round(c.value * c.currency.factor);
    return {
      total: total > 0 && total <= 1e12 ? total : 0,
      originalAmount: c.value,
      originalCurrency: unit,
      rialConverted,
      amountLabel: best.keyword || "",
      amountRaw: c.raw
    };
  }
  function gregorianToIso(y, m, d) {
    if (y < 2e3 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return "";
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return "";
    return `${y}-${pad2(m)}-${pad2(d)}`;
  }
  function validJalali(jy, jm, jd) {
    if (jy < 1390 || jy > 1425 || jm < 1 || jm > 12 || jd < 1) return false;
    return jd <= jalaliMonthLength(jy, jm);
  }
  function extractDate(lines) {
    const candidates = [];
    const add = (iso, text, lineIdx, source) => {
      if (!iso) return;
      const line = lines[lineIdx] || "";
      let score = 10 - lineIdx * 0.5;
      if (source === "jalali") score += 5;
      if (/(?:^|\s)تاریخ(?:\s|:|$)/.test(line) || /date/i.test(line)) score += 25;
      if (/(?:تاریخ\s*(?:خرید|فاکتور|فیش|رسید|ثبت|صدور|صورتحساب))/.test(line)) score += 10;
      if (/(?:چاپ|انقضا|اعتبار|انقضاء)/.test(line)) score -= 12;
      candidates.push({ iso, text, source, score, lineIdx });
    };
    lines.forEach((line, li) => {
      let m;
      const jalRe = /(?<!\d)(1[34]\d{2})\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(\d{1,2})(?!\d)/g;
      while ((m = jalRe.exec(line)) !== null) {
        const jy = Number(m[1]);
        const jm = Number(m[2]);
        const jd = Number(m[3]);
        if (!validJalali(jy, jm, jd)) continue;
        add(jalaliToIso(jy, jm, jd), m[0], li, "jalali");
      }
      for (const month of MONTHS2) {
        const escaped = month.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const dm = new RegExp(`(\\d{1,2})\\s*(?:\u0645\u0627\u0647\\s+)?${escaped}\\s*(\\d{2,4})`, "g");
        while ((m = dm.exec(line)) !== null) {
          let jy = Number(m[2]);
          if (jy < 100) jy += jy < 50 ? 1400 : 1300;
          const jd = Number(m[1]);
          if (!validJalali(jy, month.idx, jd)) continue;
          add(jalaliToIso(jy, month.idx, jd), m[0], li, "jalali");
        }
        const md = new RegExp(`${escaped}\\s*(\\d{1,2})\\s*(?:\u0645\u0627\u0647\\s*)?(\\d{4})`, "g");
        while ((m = md.exec(line)) !== null) {
          const jy = Number(m[2]);
          const jd = Number(m[1]);
          if (!validJalali(jy, month.idx, jd)) continue;
          add(jalaliToIso(jy, month.idx, jd), m[0], li, "jalali");
        }
      }
      const gregYmd = /(?<!\d)(20\d{2}|19\d{2})\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(\d{1,2})(?!\d)/g;
      while ((m = gregYmd.exec(line)) !== null) {
        const iso = gregorianToIso(Number(m[1]), Number(m[2]), Number(m[3]));
        if (iso) add(iso, m[0], li, "gregorian");
      }
      const gregDmy = /(?<!\d)(\d{1,2})\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(20\d{2}|19\d{2})(?!\d)/g;
      while ((m = gregDmy.exec(line)) !== null) {
        const iso = gregorianToIso(Number(m[3]), Number(m[2]), Number(m[1]));
        if (iso) add(iso, m[0], li, "gregorian");
      }
    });
    if (!candidates.length) return { date: "", dateSource: "", dateNote: "" };
    candidates.sort((a, b) => b.score - a.score || a.lineIdx - b.lineIdx);
    const best = candidates[0];
    return {
      date: best.iso,
      dateSource: best.source,
      dateNote: best.source === "gregorian" ? "\u062A\u0627\u0631\u06CC\u062E \u0645\u06CC\u0644\u0627\u062F\u06CC \u0639\u06A9\u0633 \u0628\u0647 \u0634\u0645\u0633\u06CC \u062A\u0628\u062F\u06CC\u0644 \u0634\u062F." : ""
    };
  }
  function cleanStoreValue(raw) {
    let v = cleanLine(raw).replace(/^[\s:：\-–—•*]+/, "").replace(/\s{2,}/g, " ").trim();
    const cut = v.search(/\s+(?:تلفن|شماره|کد|تاریخ|ساعت|آدرس|فکس|موبایل|پیگیری|مرجع|فاکتور|رسید|صندوق)\s*[:：\-]?/);
    if (cut > 0) v = v.slice(0, cut);
    v = v.replace(/[\s,،:：\-–—|]+$/g, "").trim();
    if (v.length > 60) v = v.slice(0, 60).trim();
    return v;
  }
  function isStoreValueOk(value) {
    if (!value || value.length < 3 || value.length > 60) return false;
    if (!/[\u0600-\u06FFA-Za-z]{2,}/.test(value)) return false;
    if (STORE_GENERIC_RE.test(value)) return false;
    if (DOC_TITLES_RE.test(value)) return false;
    if (STORE_BAD_RE.test(value)) return false;
    return true;
  }
  function storeFromLabel(line) {
    let m = STORE_COLON_RE.exec(line);
    if (m) {
      const label = m[1].trim();
      let value = cleanStoreValue(m[2]);
      if (!isStoreValueOk(value)) return "";
      if (/^فروشگاه/.test(label) && !/^فروشگاه/.test(value)) value = "\u0641\u0631\u0648\u0634\u06AF\u0627\u0647 " + value;
      return value;
    }
    m = STORE_SPACE_RE.exec(line);
    if (m) {
      const label = m[1].trim();
      const rest = cleanStoreValue(m[2]);
      if (!rest || STORE_GENERIC_RE.test(rest) || STORE_HEADER_BAD_START_RE.test(rest)) return "";
      const value = /^فروشنده$/.test(label) ? cleanStoreValue(rest) : cleanStoreValue(line);
      return isStoreValueOk(value) ? value : "";
    }
    return "";
  }
  function isHeaderStoreCandidate(line) {
    if (!line || line.length < 3 || line.length > 55) return false;
    if (!/[\u0600-\u06FFA-Za-z]{2,}/.test(line)) return false;
    if (DOC_TITLES_RE.test(line)) return false;
    if (STORE_HEADER_BAD_START_RE.test(line)) return false;
    if (STORE_BAD_RE.test(line)) return false;
    if (/\d{1,4}\s*[\/\-.]\s*\d{1,2}/.test(line)) return false;
    if (/\d{1,2}:\d{2}/.test(line)) return false;
    if (/(?:\d[,\u066c\u060c.\u066b]\d{3}|\d{5,})/.test(line)) return false;
    return true;
  }
  function extractStore(lines) {
    const candidates = [];
    for (let li = 0; li < lines.length; li += 1) {
      const line = lines[li];
      const labeled = storeFromLabel(line);
      if (labeled) {
        candidates.push({ value: labeled, score: 80 - Math.min(li, 40) });
        continue;
      }
      if (li >= 12) continue;
      const cleaned = cleanStoreValue(line);
      if (!isHeaderStoreCandidate(cleaned)) continue;
      let score = 30 - li * 1.5;
      if (STORE_WORD_RE.test(cleaned)) score += 25;
      if (cleaned.length > 38) score -= 5;
      candidates.push({ value: cleaned, score });
    }
    if (!candidates.length) return "";
    candidates.sort((a, b) => b.score - a.score);
    return candidates[0].value;
  }
  function extractReceiptInfo(rawText) {
    const original = String(rawText || "").trim();
    const lines = normalizeLines(original);
    if (!lines.length) {
      return {
        total: 0,
        originalAmount: 0,
        originalCurrency: "",
        rialConverted: false,
        amountLabel: "",
        store: "",
        date: "",
        dateSource: "",
        dateNote: "",
        rawText: original
      };
    }
    const amount = extractAmount(lines);
    const date = extractDate(lines);
    const store = extractStore(lines);
    return {
      ...amount,
      store,
      ...date,
      rawText: original
    };
  }
  var ITEM_SKIP_RE = /(?:جمع|مبلغ|قابل\s+پرداخت|پرداخت|بدهی|مانده|تخفیف|مالیات|عوارض|کرایه|اجرت|نقدی|کارت|تراکنش|موجودی|فاکتور|رسید|فیش|صورت\s*حساب|صورتحساب|تاریخ|ساعت|تلفن|موبایل|آدرس|شعبه|صندوق|شماره|\bکد\b|شناسه|اقتصادی|پستی|خریدار|مشتری|فروشنده|فروشگاه|ایمیل|www|اینستاگرام|تلگرام|بانک|حساب|سفارش|پیگیری|مرجع|ردیف|شرح\s+کالا|نام\s+کالا|قیمت\s+واحد|قیمت\s+کل|تعداد|واحد|کالا|اقلام|جزئیات|مشخصات|پذیرنده|پایانه|عابربانک)/i;
  var ITEM_HEADER_RE = /^(?:ردیف|شرح|نام\s+کالا|کالا|تعداد|واحد|قیمت|مبلغ|جمع|اقلام|جزئیات)/;
  var ITEM_UNIT_RE = /(کیلوگرم|کیلو|گرم|عدد|بسته|لیتر|متر|کارتن|جعبه|دستگاه|جلد|شانه|بطری|قوطی|کیسه|حلقه|ورق|تخته|جفت|عددی)/;
  function itemKey(name, total) {
    return cleanLine(name).replace(/\s+/g, " ").toLowerCase() + "|" + Math.round(total);
  }
  function extractReceiptItems(rawText) {
    const lines = normalizeLines(String(rawText || ""));
    const items = [];
    const seen = /* @__PURE__ */ new Set();
    if (!lines.length) return items;
    const numbersOf = (lineText) => {
      const out = [];
      const masked = maskNonAmount(lineText);
      NUMBER_RE.lastIndex = 0;
      let m;
      while ((m = NUMBER_RE.exec(masked)) !== null) {
        const raw = m[0];
        const val = parseAmountToken(raw);
        if (!(val > 0)) continue;
        const start = m.index;
        const end = start + raw.length;
        const before = lineText.slice(Math.max(0, start - 14), start);
        const after = lineText.slice(end, end + 14);
        const wordB = (before.match(CURRENCY_RE) || [""])[0];
        const wordA = (after.match(CURRENCY_RE) || [""])[0];
        const isRial = RIAL_RE.test(wordB) || RIAL_RE.test(wordA);
        out.push({ raw, val, start, end, toman: isRial ? val * 0.1 : val });
      }
      return out;
    };
    const addItem = (nameRaw, nums, lineForUnit) => {
      if (items.length >= 25) return;
      let name = cleanLine(nameRaw).replace(/^[\d\s.\-–—•*#|]+/, "").replace(/[:：\-–—|]+$/g, "").replace(/\s{2,}/g, " ").trim();
      if (!name || name.length < 2 || name.length > 60) return;
      if (!/[\u0600-\u06FFA-Za-z]{2,}/.test(name)) return;
      if (ITEM_SKIP_RE.test(name)) return;
      if (DOC_TITLES_RE.test(name)) return;
      const vals = nums.filter((n) => n.toman >= 100 && n.toman <= 1e12);
      if (!vals.length) return;
      let qty = 1;
      let total = 0;
      let unitPrice = 0;
      const isSmallInt = (n) => Number.isInteger(n.val) && n.val >= 1 && n.val <= 1e3 && !hasGroupSeparator(n.raw);
      if (vals.length === 1) {
        total = vals[0].toman;
      } else if (vals.length === 2) {
        const [a, b] = vals;
        if (isSmallInt(a) && a.val * 1e3 <= b.toman) {
          qty = a.val;
          total = b.toman;
          unitPrice = total / qty;
        } else if (isSmallInt(b) && b.val * 1e3 <= a.toman) {
          qty = b.val;
          total = a.toman * b.val;
          unitPrice = a.toman;
        } else {
          total = b.toman;
          if (a.toman > 0 && a.toman < total) unitPrice = a.toman;
        }
      } else {
        total = vals[vals.length - 1].toman;
        for (const c of vals.slice(0, -1)) {
          if (isSmallInt(c) && c.toman * 1e3 <= total * 1.05) {
            qty = c.val;
            break;
          }
        }
        unitPrice = qty > 0 ? total / qty : total;
      }
      total = Math.round(total);
      if (!(total >= 100) || total > 1e12) return;
      if (!(qty > 0)) qty = 1;
      if (!(unitPrice > 0)) unitPrice = total / qty;
      unitPrice = Math.round(unitPrice * 100) / 100;
      const unitMatch = ITEM_UNIT_RE.exec(lineForUnit || "");
      const unit = unitMatch ? unitMatch[1] : "";
      const key = itemKey(name, total);
      if (seen.has(key)) return;
      seen.add(key);
      items.push({
        name: name.slice(0, 60),
        qty,
        unit,
        unitPrice,
        totalPrice: total
      });
    };
    for (let li = 0; li < lines.length; li += 1) {
      const line = lines[li];
      if (!line || line.length < 3) continue;
      if (ITEM_HEADER_RE.test(line) && !/\d{3,}/.test(line)) continue;
      if (ITEM_SKIP_RE.test(line)) continue;
      let nums = numbersOf(line);
      let nameSource = line;
      let unitLine = line;
      if (!nums.length) {
        if (!/[\u0600-\u06FFA-Za-z]{2,}/.test(line)) continue;
        const next = lines[li + 1];
        if (!next || !isValueOnlyLine(next)) continue;
        const nextNums = numbersOf(next);
        if (!nextNums.length) continue;
        nums = nextNums;
        nameSource = line;
        unitLine = line + " " + next;
      }
      if (!nums.length) continue;
      const cut = nums[0].start;
      let name = nameSource.slice(0, cut).trim();
      if (!name || !/[\u0600-\u06FFA-Za-z]{2,}/.test(name)) {
        name = nameSource.replace(NUMBER_RE, " ").replace(/(?:ریال|تومان|تومن|IRR|IRT)/gi, " ").replace(/\s+/g, " ").trim();
      }
      if (name && ITEM_UNIT_RE.test(name) && name.replace(ITEM_UNIT_RE, "").replace(/\s+/g, "").length < 2) continue;
      addItem(name, nums, unitLine);
    }
    return items;
  }

  // src/ocr.js
  var ReceiptOcr = registerPlugin("ReceiptOcr");
  function isOcrSupported() {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
  }
  async function recognizeReceiptImage(dataUrl) {
    if (!isOcrSupported()) throw new Error("\u062E\u0648\u0627\u0646\u062F\u0646 \u062E\u0648\u062F\u06A9\u0627\u0631 \u0639\u06A9\u0633 \u0641\u0642\u0637 \u062F\u0631 \u0646\u0633\u062E\u0647 \u0627\u0646\u062F\u0631\u0648\u06CC\u062F \u0641\u0639\u0627\u0644 \u0627\u0633\u062A.");
    const res = await ReceiptOcr.recognize({ dataUrl });
    return String(res && res.text || "");
  }

  // src/categories.js
  var DEFAULT_CATEGORIES = ["\u062E\u0648\u0631\u0627\u06A9\u06CC", "\u062D\u0645\u0644\u200C\u0648\u0646\u0642\u0644", "\u0627\u062F\u0627\u0631\u06CC", "\u0646\u0638\u0627\u0641\u062A", "\u0645\u0647\u0645\u0627\u0646\u06CC", "\u062A\u0639\u0645\u06CC\u0631\u0627\u062A", "\u0633\u0627\u06CC\u0631"];
  function normalizeCategories(raw) {
    const list = [];
    const seen = /* @__PURE__ */ new Set();
    const add = (name, budget) => {
      const n = String(name == null ? "" : name).replace(/\s+/g, " ").trim().slice(0, 40);
      if (!n) return;
      const key = n.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      const b = Number(budget);
      list.push({ name: n, budget: Number.isFinite(b) && b > 0 ? Math.round(b) : 0 });
    };
    if (Array.isArray(raw)) {
      for (const item of raw) {
        if (typeof item === "string") add(item, 0);
        else if (item && typeof item === "object") add(item.name, item.budget);
      }
    }
    if (!list.length) {
      for (const n of DEFAULT_CATEGORIES) add(n, 0);
    }
    return list;
  }

  // src/widget.js
  init_dist();
  var TankhahWidget = registerPlugin("TankhahWidget");
  function isWidgetSupported() {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
  }
  async function updateHomeWidget(data) {
    if (!isWidgetSupported()) return;
    try {
      await TankhahWidget.update(data || {});
    } catch (err) {
      console.warn("widget update failed", err);
    }
  }

  // src/pdf.js
  init_dist();
  var ReportPdf = registerPlugin("ReportPdf");
  var faNum = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 0 });
  function fmt(n) {
    const v = Math.round(Number(n) || 0);
    return faNum.format(Number.isFinite(v) ? v : 0);
  }
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[c]);
  }
  function barRows(rows, showBudget) {
    if (!rows.length) return '<div class="empty">\u062F\u0627\u062F\u0647\u200C\u0627\u06CC \u0628\u0631\u0627\u06CC \u0646\u0645\u0627\u06CC\u0634 \u0646\u06CC\u0633\u062A.</div>';
    const max = Math.max(...rows.map((r) => r.total), 1);
    return rows.map((r) => {
      const pct = Math.max(3, Math.min(100, Math.round(r.total / max * 100)));
      const over = showBudget && r.budget > 0 && r.total > r.budget;
      let sub = "";
      if (showBudget && r.budget > 0) {
        const left = r.budget - r.total;
        sub = `<div class="sub">\u0628\u0648\u062F\u062C\u0647: ${fmt(r.budget)} \u062A\u0648\u0645\u0627\u0646 \u2022 ${left >= 0 ? "\u0645\u0627\u0646\u062F\u0647: " + fmt(left) : "\u0628\u06CC\u0634 \u0627\u0632 \u0628\u0648\u062F\u062C\u0647: " + fmt(Math.abs(left))} \u062A\u0648\u0645\u0627\u0646</div>`;
      }
      return `<div class="bar">
      <div class="bar-top"><span>${esc(r.label)}</span><b>${fmt(r.total)} \u062A\u0648\u0645\u0627\u0646</b></div>
      <div class="track"><div class="fill${over ? " over" : ""}" style="width:${pct}%"></div></div>
      ${sub}
    </div>`;
    }).join("");
  }
  function buildReportHtml(data) {
    const rows = data.purchases.map((p, i) => `<tr>
    <td>${fmt(i + 1)}</td>
    <td>${esc(p.name)}</td>
    <td>${esc(p.category || "\u0628\u062F\u0648\u0646 \u062F\u0633\u062A\u0647")}</td>
    <td>${fmt(p.qty)} ${esc(p.unit || "")}</td>
    <td>${esc(p.store || "\u2014")}</td>
    <td>${esc(p.taxId || "\u2014")}</td>
    <td>${esc(p.dateLabel || "")}</td>
    <td class="num">${p.totalPrice > 0 ? fmt(p.totalPrice) : "\u2014"}</td>
  </tr>`).join("");
    const budgetLine = data.budget > 0 ? `<div class="budget">
        <span>\u062A\u0646\u062E\u0648\u0627\u0647 \u062F\u0648\u0631\u0647: <b>${fmt(data.budget)} \u062A\u0648\u0645\u0627\u0646</b></span>
        <span>\u0647\u0632\u06CC\u0646\u0647 \u062F\u0648\u0631\u0647: <b>${fmt(data.spent)} \u062A\u0648\u0645\u0627\u0646</b></span>
        <span>\u0645\u0627\u0646\u062F\u0647 \u062A\u0646\u062E\u0648\u0627\u0647: <b>${fmt(data.remaining)} \u062A\u0648\u0645\u0627\u0646</b></span>
      </div>` : "";
    return `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<title>\u06AF\u0632\u0627\u0631\u0634 \u062A\u0646\u062E\u0648\u0627\u0647 \u0645\u0646</title>
<style>
  @page { size: A4; margin: 12mm; }
  * { box-sizing: border-box; }
  body { font-family: Tahoma, "Vazirmatn", "Segoe UI", sans-serif; direction: rtl; color: #0f172a; font-size: 11px; line-height: 1.7; margin: 0; }
  h1 { font-size: 18px; margin: 0 0 2px; color: #0f766e; }
  .head { border-bottom: 2px solid #0f766e; padding-bottom: 8px; margin-bottom: 10px; display: flex; justify-content: space-between; align-items: flex-end; gap: 10px; }
  .head .meta { font-size: 10px; color: #475569; }
  h2 { font-size: 13px; margin: 14px 0 6px; color: #0f766e; border-right: 3px solid #0f766e; padding-right: 6px; }
  .cards { display: flex; gap: 8px; }
  .card { flex: 1; border: 1px solid #dbe3ea; border-radius: 8px; padding: 7px 9px; background: #f8fafc; }
  .card .n { font-size: 14px; font-weight: bold; }
  .card .l { font-size: 9px; color: #64748b; }
  .budget { display: flex; gap: 14px; flex-wrap: wrap; border: 1px solid #dbe3ea; border-radius: 8px; padding: 7px 9px; margin-top: 8px; background: #f0fdfa; }
  .bar { margin-bottom: 7px; }
  .bar-top { display: flex; justify-content: space-between; gap: 8px; font-size: 10px; }
  .track { height: 6px; background: #e2e8f0; border-radius: 99px; overflow: hidden; margin-top: 2px; }
  .fill { height: 100%; background: #0f766e; border-radius: 99px; }
  .fill.over { background: #dc2626; }
  .sub { font-size: 9px; color: #64748b; margin-top: 2px; }
  .empty { color: #64748b; font-size: 10px; }
  table { width: 100%; border-collapse: collapse; margin-top: 4px; }
  th, td { border: 1px solid #dbe3ea; padding: 4px 5px; text-align: right; font-size: 10px; }
  th { background: #0f766e; color: #fff; font-weight: bold; }
  tr:nth-child(even) td { background: #f8fafc; }
  td.num { text-align: left; direction: ltr; white-space: nowrap; }
  .note { font-size: 9px; color: #64748b; margin-top: 6px; }
  .foot { margin-top: 10px; font-size: 9px; color: #64748b; border-top: 1px solid #dbe3ea; padding-top: 5px; }
</style>
</head>
<body>
  <div class="head">
    <div>
      <h1>\u06AF\u0632\u0627\u0631\u0634 \u0647\u0632\u06CC\u0646\u0647\u200C\u0647\u0627\u06CC \u062A\u0646\u062E\u0648\u0627\u0647</h1>
      <div class="meta">\u0628\u0627\u0632\u0647: ${esc(data.rangeLabel)}${data.periodLabel ? " \u2014 " + esc(data.periodLabel) : ""}</div>
    </div>
    <div class="meta">\u062A\u0646\u062E\u0648\u0627\u0647 \u0645\u0646 \u2022 ${esc(data.generatedAt)}</div>
  </div>

  <div class="cards">
    <div class="card"><div class="n">${fmt(data.total)}</div><div class="l">\u062C\u0645\u0639 \u0647\u0632\u06CC\u0646\u0647 (\u062A\u0648\u0645\u0627\u0646)</div></div>
    <div class="card"><div class="n">${fmt(data.count)}</div><div class="l">\u062A\u0639\u062F\u0627\u062F \u062E\u0631\u06CC\u062F</div></div>
    <div class="card"><div class="n">${fmt(data.avg)}</div><div class="l">\u0645\u06CC\u0627\u0646\u06AF\u06CC\u0646 \u0647\u0631 \u062E\u0631\u06CC\u062F (\u062A\u0648\u0645\u0627\u0646)</div></div>
  </div>
  ${budgetLine}

  <h2>\u0647\u0632\u06CC\u0646\u0647 \u0628\u0631 \u0627\u0633\u0627\u0633 \u062F\u0633\u062A\u0647\u200C\u0628\u0646\u062F\u06CC</h2>
  ${barRows([...data.categories], true)}

  <h2>\u0647\u0632\u06CC\u0646\u0647 \u0628\u0631 \u0627\u0633\u0627\u0633 \u0641\u0631\u0648\u0634\u06AF\u0627\u0647</h2>
  ${barRows([...data.stores], false)}

  <h2>\u0641\u0647\u0631\u0633\u062A \u062E\u0631\u06CC\u062F\u0647\u0627</h2>
  ${data.purchases.length ? `<table>
    <thead><tr><th>\u0631\u062F\u06CC\u0641</th><th>\u0646\u0627\u0645 \u062E\u0631\u06CC\u062F</th><th>\u062F\u0633\u062A\u0647\u200C\u0628\u0646\u062F\u06CC</th><th>\u062A\u0639\u062F\u0627\u062F</th><th>\u0641\u0631\u0648\u0634\u06AF\u0627\u0647</th><th>\u06A9\u062F \u0645\u0644\u06CC/\u0627\u0642\u062A\u0635\u0627\u062F\u06CC</th><th>\u062A\u0627\u0631\u06CC\u062E</th><th>\u0642\u06CC\u0645\u062A (\u062A\u0648\u0645\u0627\u0646)</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>` : '<div class="empty">\u062E\u0631\u06CC\u062F\u06CC \u062F\u0631 \u0627\u06CC\u0646 \u0628\u0627\u0632\u0647 \u0646\u06CC\u0633\u062A.</div>'}
  ${data.noPrice > 0 ? `<div class="note">${fmt(data.noPrice)} \u062E\u0631\u06CC\u062F \u0628\u062F\u0648\u0646 \u0642\u06CC\u0645\u062A (\u062F\u0631 \u0627\u0646\u062A\u0638\u0627\u0631 \u062A\u06A9\u0645\u06CC\u0644) \u062F\u0631 \u0627\u06CC\u0646 \u0628\u0627\u0632\u0647 \u0647\u0633\u062A \u0648 \u062F\u0631 \u062C\u0645\u0639 \u0647\u0632\u06CC\u0646\u0647 \u062D\u0633\u0627\u0628 \u0646\u0634\u062F\u0647 \u0627\u0633\u062A.</div>` : ""}
  <div class="foot">\u0627\u06CC\u0646 \u06AF\u0632\u0627\u0631\u0634 \u06A9\u0627\u0645\u0644\u0627\u064B \u0622\u0641\u0644\u0627\u06CC\u0646 \u0648 \u0631\u0648\u06CC \u0647\u0645\u06CC\u0646 \u06AF\u0648\u0634\u06CC \u0633\u0627\u062E\u062A\u0647 \u0634\u062F\u0647 \u0627\u0633\u062A.</div>
</body>
</html>`;
  }
  async function printReportPdf(html, fileName) {
    if (isNativePlatform()) {
      const res = await ReportPdf.printHtml({ html, fileName });
      if (res && res.base64) {
        const blob = dataURLToBlob("data:application/pdf;base64," + res.base64);
        await saveBlobFile(blob, fileName, "application/pdf");
        return { native: true };
      }
      return { printed: true };
    }
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(html);
    doc.close();
    await new Promise((r) => setTimeout(r, 350));
    try {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    } finally {
      setTimeout(() => iframe.remove(), 6e4);
    }
    return { printed: true };
  }

  // src/billing.js
  init_dist();
  var NativeBilling = registerPlugin("TankhahBilling");
  var TRIAL_DAYS = 30;
  var SUBSCRIPTION_PRODUCTS = {
    monthly: { id: "tankhah_monthly", label: "\u0645\u0627\u0647\u0627\u0646\u0647", price: "\u06F4\u06F9\u066C\u06F0\u06F0\u06F0 \u062A\u0648\u0645\u0627\u0646", days: 30 },
    yearly: { id: "tankhah_yearly", label: "\u0633\u0627\u0644\u0627\u0646\u0647", price: "\u06F3\u06F9\u06F9\u066C\u06F0\u06F0\u06F0 \u062A\u0648\u0645\u0627\u0646", days: 365 }
  };
  var LIFETIME_PRODUCT = {
    id: "tankhah_lifetime",
    label: "\u062E\u0631\u06CC\u062F \u06A9\u0627\u0645\u0644 \u0628\u0631\u0646\u0627\u0645\u0647",
    price: ""
  };
  var PRODUCT_IDS = [
    SUBSCRIPTION_PRODUCTS.monthly.id,
    SUBSCRIPTION_PRODUCTS.yearly.id,
    LIFETIME_PRODUCT.id
  ];
  function isNativeBilling() {
    return Capacitor.isNativePlatform();
  }
  async function fetchBillingStatus() {
    if (!isNativeBilling()) return { active: false, lifetime: false, native: false, error: "not_native" };
    try {
      const res = await NativeBilling.status();
      return { ...res, native: true };
    } catch (err) {
      return {
        active: false,
        lifetime: false,
        native: true,
        error: String(err && (err.code || err.message) || "unknown")
      };
    }
  }
  async function purchaseSubscription(productId) {
    if (!isNativeBilling()) {
      const e = new Error("not_native");
      e.code = "not_native";
      throw e;
    }
    return NativeBilling.subscribe({ productId });
  }
  async function purchaseLifetime(productId) {
    if (!isNativeBilling()) {
      const e = new Error("not_native");
      e.code = "not_native";
      throw e;
    }
    return NativeBilling.purchase({ productId });
  }

  // src/main.js
  var $ = (id) => document.getElementById(id);
  var $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  var state = {
    purchases: [],
    settings: {
      budget: 0,
      periodStart: "month",
      lastBackupAt: "",
      warnThreshold: 80,
      theme: "system",
      categories: normalizeCategories()
    },
    undo: { timer: null, onUndo: null },
    view: "dashboard",
    returnView: "dashboard",
    currentId: null,
    draftPhotos: [],
    formPhotosLoaded: true,
    formDirty: false,
    formSource: "manual",
    priceMode: null,
    draftPhotoUrls: [],
    photoModalUrl: null,
    editingPhotoId: null,
    reportRange: "month",
    pendingImport: null,
    datePicker: { jy: 1405, jm: 9 },
    listening: false,
    voiceBusy: false,
    voiceProcessing: false,
    formVoiceActive: false,
    voiceSession: 0,
    lastPartial: "",
    photoBusy: false,
    pendingPhotoKind: "invoice",
    pendingPhotoSource: "camera",
    ocrBusy: false,
    ocrSuggestion: null,
    ocrPhotoId: null,
    ocrRequestId: 0,
    dateTouched: false,
    confirmCallback: null,
    toastTimer: null,
    trialStartAt: "",
    sub: { active: false, productId: "", orderId: "", checkedAt: "" },
    lifetime: { active: false, productId: "", orderId: "", checkedAt: "" },
    prices: {},
    billingBusy: false
  };
  var faNum2 = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 2 });
  function fmtNum(n) {
    const v = Number(n);
    return faNum2.format(Number.isFinite(v) ? v : 0);
  }
  function money(n) {
    return fmtNum(Math.round(Number(n) || 0)) + " \u062A\u0648\u0645\u0627\u0646";
  }
  function num(v) {
    const s2 = toEnglishDigits(String(v == null ? "" : v)).replace(/[,٬\s]/g, "");
    const n = parseFloat(s2);
    return Number.isFinite(n) ? n : 0;
  }
  function inputNum(id) {
    return num($(id).value);
  }
  function round2(n) {
    return Math.round((Number(n) || 0) * 100) / 100;
  }
  function cleanNum(n) {
    const v = Number(n);
    if (!Number.isFinite(v)) return "";
    if (Math.abs(v - Math.round(v)) < 1e-9) return String(Math.round(v));
    return String(Math.round(v * 100) / 100);
  }
  function esc2(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[c]);
  }
  function newId(prefix = "p") {
    try {
      if (globalThis.crypto && typeof globalThis.crypto.randomUUID === "function") {
        return prefix + "_" + globalThis.crypto.randomUUID();
      }
    } catch (e) {
    }
    return prefix + "_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 10);
  }
  function nowIso() {
    return (/* @__PURE__ */ new Date()).toISOString();
  }
  function cleanTaxId(v) {
    return toEnglishDigits(String(v || "")).replace(/[\s-]/g, "");
  }
  function normalizePurchase(raw) {
    const q = Number(raw && raw.qty);
    const up = Number(raw && raw.unitPrice);
    const tp = Number(raw && raw.totalPrice);
    const now = nowIso();
    const source = ["manual", "voice", "photo", "excel", "mixed"].includes(raw && raw.source) ? raw.source : "manual";
    return {
      id: raw && raw.id ? String(raw.id) : newId("p"),
      name: String(raw && raw.name || "").trim() || "\u0628\u062F\u0648\u0646 \u0646\u0627\u0645",
      qty: q > 0 ? q : 1,
      unit: String(raw && raw.unit || "").trim(),
      store: String(raw && raw.store || "").trim(),
      category: String(raw && raw.category || "").trim(),
      unitPrice: Number.isFinite(up) && up > 0 ? round2(up) : 0,
      totalPrice: Number.isFinite(tp) && tp > 0 ? round2(tp) : 0,
      requestCode: String(raw && raw.requestCode || "").trim(),
      taxId: cleanTaxId(raw && raw.taxId),
      note: String(raw && raw.note || "").trim(),
      date: /^\d{4}-\d{2}-\d{2}$/.test(String(raw && raw.date || "")) ? raw.date : todayISO(),
      status: raw && raw.status === "pending" ? "pending" : "done",
      source,
      photoCount: Math.max(0, Math.floor(Number(raw && raw.photoCount) || 0)),
      createdAt: raw && raw.createdAt || now,
      updatedAt: raw && raw.updatedAt || raw && raw.createdAt || now
    };
  }
  function sortPurchases() {
    state.purchases.sort((a, b) => {
      const d = String(b.date || "").localeCompare(String(a.date || ""));
      if (d !== 0) return d;
      return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
    });
  }
  function showToast(msg) {
    const el = $("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => el.classList.add("hidden"), 3e3);
  }
  function openModal(id) {
    const el = typeof id === "string" ? $(id) : id;
    if (el) el.classList.remove("hidden");
  }
  function closeModalEl(el) {
    if (!el) return;
    if (el.id === "modal-photo") {
      if (state.photoModalUrl) {
        URL.revokeObjectURL(state.photoModalUrl);
        state.photoModalUrl = null;
      }
      state.editingPhotoId = null;
    }
    if (el.id === "modal-confirm") state.confirmCallback = null;
    el.classList.add("hidden");
  }
  function openConfirm(title, body, okText, callback) {
    $("confirm-title").textContent = title;
    $("confirm-body").textContent = body;
    $("confirm-ok").textContent = okText || "\u062A\u0627\u06CC\u06CC\u062F";
    state.confirmCallback = callback;
    openModal("modal-confirm");
  }
  function spentForPeriod(period) {
    const start = periodStartISO(period);
    const end = todayISO();
    return state.purchases.reduce((sum, p) => {
      if (start && p.date < start) return sum;
      if (p.date > end) return sum;
      return p.totalPrice > 0 ? sum + p.totalPrice : sum;
    }, 0);
  }
  function backupAgeDays() {
    const raw = state.settings && state.settings.lastBackupAt;
    if (!raw) return null;
    const t = new Date(raw).getTime();
    if (!Number.isFinite(t)) return null;
    return Math.floor((Date.now() - t) / 864e5);
  }
  function backupStatusText() {
    const raw = state.settings && state.settings.lastBackupAt;
    if (!raw || !Number.isFinite(new Date(raw).getTime())) return "\u0647\u0646\u0648\u0632 \u067E\u0634\u062A\u06CC\u0628\u0627\u0646 \u06A9\u0627\u0645\u0644 \u0646\u06AF\u0631\u0641\u062A\u0647\u200C\u0627\u06CC\u062F. \u062F\u0627\u062F\u0647\u200C\u0647\u0627 \u0648 \u0639\u06A9\u0633\u200C\u0647\u0627 \u0641\u0642\u0637 \u0631\u0648\u06CC \u0647\u0645\u06CC\u0646 \u06AF\u0648\u0634\u06CC \u0647\u0633\u062A\u0646\u062F.";
    return "\u0622\u062E\u0631\u06CC\u0646 \u067E\u0634\u062A\u06CC\u0628\u0627\u0646 \u06A9\u0627\u0645\u0644: " + formatJalali(String(raw).slice(0, 10), "long");
  }
  function renderBackupAlert() {
    const el = $("backup-alert");
    if (!el) return;
    const age = backupAgeDays();
    const show = state.purchases.length > 0 && (age === null || age >= 30);
    el.classList.toggle("hidden", !show);
    if (!show) {
      el.innerHTML = "";
      return;
    }
    el.innerHTML = (age === null ? "<span>\u26A0\uFE0F \u0647\u0646\u0648\u0632 \u067E\u0634\u062A\u06CC\u0628\u0627\u0646 \u06A9\u0627\u0645\u0644 \u0646\u06AF\u0631\u0641\u062A\u0647\u200C\u0627\u06CC\u062F. \u0627\u06AF\u0631 \u06AF\u0648\u0634\u06CC \u062E\u0631\u0627\u0628 \u0634\u0648\u062F \u06CC\u0627 \u0628\u0631\u0646\u0627\u0645\u0647 \u062D\u0630\u0641 \u0634\u0648\u062F\u060C \u062F\u0627\u062F\u0647\u200C\u0647\u0627 \u0627\u0632 \u0628\u06CC\u0646 \u0645\u06CC\u200C\u0631\u0648\u0646\u062F.</span>" : `<span>\u26A0\uFE0F ${fmtNum(age)} \u0631\u0648\u0632 \u0627\u0632 \u0622\u062E\u0631\u06CC\u0646 \u067E\u0634\u062A\u06CC\u0628\u0627\u0646 \u06A9\u0627\u0645\u0644 \u06AF\u0630\u0634\u062A\u0647 \u0627\u0633\u062A.</span>`) + '<button type="button" class="btn small primary backup-btn" data-action="export-json">\u067E\u0634\u062A\u06CC\u0628\u0627\u0646 \u0628\u06AF\u06CC\u0631\u06CC\u062F</button>';
  }
  function limitInfo() {
    const budget = Number(state.settings.budget) || 0;
    const spent = spentForPeriod(state.settings.periodStart);
    const remaining = budget - spent;
    const pct = budget > 0 ? spent / budget * 100 : 0;
    const rawT = Number(state.settings.warnThreshold);
    const warnPct = Number.isFinite(rawT) && rawT >= 0 ? rawT : 80;
    const over = budget > 0 && spent > budget;
    const near = budget > 0 && !over && warnPct > 0 && pct >= warnPct;
    return { budget, spent, remaining, pct, warnPct, over, near };
  }
  function renderLimitAlert() {
    const el = $("limit-alert");
    if (!el) return;
    const info = limitInfo();
    if (info.over) {
      el.className = "limit-alert over";
      el.innerHTML = `<span>\u26D4 \u062A\u0646\u062E\u0648\u0627\u0647 \u062F\u0648\u0631\u0647 \u062A\u0645\u0627\u0645 \u0634\u062F\u0647 \u0648 ${money(Math.abs(info.remaining))} \u0628\u06CC\u0634\u062A\u0631 \u0627\u0632 \u0633\u0642\u0641 \u062E\u0631\u062C \u0634\u062F\u0647 \u0627\u0633\u062A.</span>`;
    } else if (info.near) {
      el.className = "limit-alert";
      el.innerHTML = `<span>\u26A0\uFE0F ${fmtNum(Math.round(info.pct))}\u066A \u062A\u0646\u062E\u0648\u0627\u0647 \u062F\u0648\u0631\u0647 \u0645\u0635\u0631\u0641 \u0634\u062F\u0647\u061B ${money(info.remaining)} \u0645\u0627\u0646\u062F\u0647 \u0627\u0633\u062A.</span>`;
    } else {
      el.className = "limit-alert hidden";
      el.innerHTML = "";
    }
  }
  function syncWidget() {
    const info = limitInfo();
    const start = periodStartISO(state.settings.periodStart);
    const end = todayISO();
    const inPeriod = state.purchases.filter((p) => (!start || p.date >= start) && p.date <= end);
    const pending = inPeriod.filter((p) => p.status === "pending").length;
    const todayList = state.purchases.filter((p) => p.date === end);
    const todaySpent = todayList.reduce((s2, p) => s2 + (p.totalPrice > 0 ? p.totalPrice : 0), 0);
    const last = state.purchases[0] || null;
    const pct = info.budget > 0 ? Math.round(info.spent / info.budget * 100) : 0;
    const periodLabel = state.settings.periodStart === "monthly" ? "\u062F\u0648\u0631\u0647: \u0645\u0627\u0647 \u0645\u06CC\u0644\u0627\u062F\u06CC" : state.settings.periodStart === "all" ? "\u062F\u0648\u0631\u0647: \u06A9\u0644 \u062E\u0631\u06CC\u062F\u0647\u0627" : "\u062F\u0648\u0631\u0647: \u0645\u0627\u0647 \u0634\u0645\u0633\u06CC";
    let statusText = "\u062F\u0631 \u0645\u062D\u062F\u0648\u062F\u0647 \u062A\u0646\u062E\u0648\u0627\u0647";
    if (!state.purchases.length) statusText = "\u0647\u0646\u0648\u0632 \u062E\u0631\u06CC\u062F\u06CC \u062B\u0628\u062A \u0646\u0634\u062F\u0647";
    else if (info.over) statusText = "\u0628\u06CC\u0634 \u0627\u0632 \u0633\u0642\u0641 \u062A\u0646\u062E\u0648\u0627\u0647";
    else if (info.budget <= 0) statusText = "\u0628\u062F\u0648\u0646 \u0633\u0642\u0641 \u062A\u0646\u062E\u0648\u0627\u0647";
    else if (info.near) statusText = "\u0646\u0632\u062F\u06CC\u06A9 \u0633\u0642\u0641 \u062A\u0646\u062E\u0648\u0627\u0647";
    updateHomeWidget({
      remaining: info.budget > 0 || state.purchases.length ? fmtNum(Math.round(info.remaining)) : "\u2014",
      budget: info.budget > 0 ? fmtNum(Math.round(info.budget)) : "\u2014",
      spent: fmtNum(Math.round(info.spent)),
      percent: String(Math.max(0, Math.min(100, pct))),
      percentText: info.budget > 0 ? fmtNum(Math.max(0, pct)) + "\u066A" : "\u2014",
      over: info.over ? "1" : "0",
      count: fmtNum(inPeriod.length),
      pending: fmtNum(pending),
      today: fmtNum(todayList.length) + " \u2022 " + money(todaySpent),
      periodLabel,
      statusText,
      lastTitle: last ? last.name : "",
      lastPrice: last ? last.totalPrice > 0 ? money(last.totalPrice) : "\u0628\u062F\u0648\u0646 \u0642\u06CC\u0645\u062A" : "",
      lastMeta: last ? [last.store, formatJalali(last.date, "short")].filter(Boolean).join(" \u2022 ") : ""
    });
  }
  function renderHeader() {
    const info = limitInfo();
    const chip = $("balance-chip");
    if (!info.budget && !state.purchases.length) {
      chip.textContent = "\u062A\u0646\u062E\u0648\u0627\u0647: \u2014";
      chip.title = "\u0645\u0628\u0644\u063A \u062A\u0646\u062E\u0648\u0627\u0647 \u0631\u0627 \u062F\u0631 \u062A\u0646\u0638\u06CC\u0645\u0627\u062A \u0648\u0627\u0631\u062F \u06A9\u0646\u06CC\u062F";
    } else {
      chip.textContent = "\u0645\u0627\u0646\u062F\u0647: " + money(info.remaining);
      chip.title = money(info.remaining);
    }
    chip.classList.toggle("warn", info.near || info.over);
    renderLimitAlert();
    syncWidget();
  }
  function refreshChrome() {
    renderHeader();
  }
  function renderCurrentView() {
    if (state.view === "dashboard") renderDashboard();
    else if (state.view === "list") renderList();
    else if (state.view === "reports") renderReports();
    else if (state.view === "settings") fillSettingsForm();
  }
  function purchaseCard(p) {
    const price = p.totalPrice > 0 ? money(p.totalPrice) : "\u0628\u062F\u0648\u0646 \u0642\u06CC\u0645\u062A";
    const meta = [];
    meta.push((fmtNum(p.qty) + " " + (p.unit || "")).trim());
    if (p.store) meta.push(esc2(p.store));
    if (p.category) meta.push("\u{1F3F7} " + esc2(p.category));
    if (p.requestCode) meta.push("\u06A9\u062F " + esc2(p.requestCode));
    if (p.taxId) meta.push("\u06A9\u062F \u0645\u0644\u06CC/\u0627\u0642\u062A\u0635\u0627\u062F\u06CC " + esc2(p.taxId));
    meta.push(formatJalali(p.date, "short"));
    const badges = [];
    if (p.status === "pending") badges.push('<span class="badge pending">\u062F\u0631 \u0627\u0646\u062A\u0638\u0627\u0631 \u062A\u06A9\u0645\u06CC\u0644</span>');
    else badges.push('<span class="badge done">\u062A\u06A9\u0645\u06CC\u0644\u200C\u0634\u062F\u0647</span>');
    if (p.photoCount > 0) badges.push('<span class="badge photo">\u{1F4CE} ' + fmtNum(p.photoCount) + " \u0645\u062F\u0631\u06A9</span>");
    return `<div class="p-card${p.status === "pending" ? " pending" : ""}" data-action="open-purchase" data-id="${esc2(p.id)}">
    <div class="p-main">
      <div class="p-name">${esc2(p.name)}</div>
      <div class="p-meta">${meta.map((m) => `<span>${m}</span>`).join("")}</div>
      <div>${badges.join("")}</div>
    </div>
    <div class="p-side"><div class="p-price${p.totalPrice > 0 ? "" : " empty"}">${price}</div>
      <div class="p-actions">
        ${p.status === "pending" ? `<button type="button" class="mini-btn ok" data-action="complete-purchase" data-id="${esc2(p.id)}">\u062A\u06A9\u0645\u06CC\u0644 \u2713</button>` : ""}
        <button type="button" class="mini-btn" data-action="duplicate-purchase" data-id="${esc2(p.id)}">\u062A\u06A9\u0631\u0627\u0631 \u062E\u0631\u06CC\u062F</button>
      </div>
    </div>
  </div>`;
  }
  function renderDashboard() {
    const budget = Number(state.settings.budget) || 0;
    const spent = spentForPeriod(state.settings.periodStart);
    const remaining = budget - spent;
    const remainingEl = $("dash-remaining");
    remainingEl.textContent = money(remaining);
    remainingEl.classList.toggle("negative", remaining < 0);
    $("dash-budget").textContent = money(budget);
    $("dash-spent").textContent = money(spent);
    const bar = $("dash-progress");
    const pct = budget > 0 ? Math.min(100, Math.max(0, spent / budget * 100)) : 0;
    bar.style.width = pct + "%";
    bar.classList.toggle("over", budget > 0 && spent > budget);
    const today = todayISO();
    $("dash-count").textContent = fmtNum(state.purchases.length);
    $("dash-pending").textContent = fmtNum(state.purchases.filter((p) => p.status === "pending").length);
    $("dash-today").textContent = fmtNum(state.purchases.filter((p) => p.date === today).length);
    $("dash-photos").textContent = fmtNum(state.purchases.reduce((s2, p) => s2 + (p.photoCount || 0), 0));
    const pending = state.purchases.filter((p) => p.status === "pending").slice(0, 5);
    $("dash-pending-list").innerHTML = pending.length ? pending.map(purchaseCard).join("") : '<div class="empty-state">\u062E\u0631\u06CC\u062F\u06CC \u062F\u0631 \u0627\u0646\u062A\u0638\u0627\u0631 \u062A\u06A9\u0645\u06CC\u0644 \u0646\u06CC\u0633\u062A.</div>';
    const recent = state.purchases.slice(0, 5);
    $("dash-recent-list").innerHTML = recent.length ? recent.map(purchaseCard).join("") : '<div class="empty-state">\u0647\u0646\u0648\u0632 \u062E\u0631\u06CC\u062F\u06CC \u062B\u0628\u062A \u0646\u0634\u062F\u0647 \u0627\u0633\u062A. \u0628\u0627 \u062F\u06A9\u0645\u0647\u200C\u0647\u0627\u06CC \u0628\u0627\u0644\u0627 \u0634\u0631\u0648\u0639 \u06A9\u0646\u06CC\u062F.</div>';
    renderBackupAlert();
    renderSubscriptionUI();
    renderHeader();
  }
  function populateCategoryFilter() {
    const sel = $("filter-category");
    if (!sel) return;
    const cur = sel.value || "all";
    const names = [];
    const seen = /* @__PURE__ */ new Set();
    const add = (n) => {
      const v = String(n || "").trim();
      if (!v || seen.has(v)) return;
      seen.add(v);
      names.push(v);
    };
    for (const c of state.settings.categories) add(c.name);
    for (const p of state.purchases) add(p.category);
    sel.innerHTML = '<option value="all">\u0647\u0645\u0647 \u062F\u0633\u062A\u0647\u200C\u0647\u0627</option>' + names.map((n) => `<option value="${esc2(n)}">${esc2(n)}</option>`).join("") + '<option value="__none">\u0628\u062F\u0648\u0646 \u062F\u0633\u062A\u0647</option>';
    sel.value = cur === "all" || cur === "__none" || names.includes(cur) ? cur : "all";
  }
  function filteredPurchases() {
    const q = normalizeFa($("search-input").value || "").toLowerCase();
    const status = $("filter-status").value || "all";
    const cat = $("filter-category") && $("filter-category").value || "all";
    return state.purchases.filter((p) => {
      if (status !== "all" && p.status !== status) return false;
      if (cat !== "all") {
        if (cat === "__none") {
          if (p.category) return false;
        } else if ((p.category || "") !== cat) return false;
      }
      if (!q) return true;
      const hay = normalizeFa([p.name, p.store, p.category, p.requestCode, p.taxId, p.note, p.unit].join(" ")).toLowerCase();
      return hay.includes(q);
    });
  }
  function renderList() {
    populateCategoryFilter();
    const list = filteredPurchases();
    const total = list.reduce((s2, p) => s2 + (p.totalPrice > 0 ? p.totalPrice : 0), 0);
    const noPrice = list.filter((p) => !(p.totalPrice > 0)).length;
    $("list-summary").textContent = `${fmtNum(list.length)} \u062E\u0631\u06CC\u062F \u2022 \u0645\u062C\u0645\u0648\u0639 \u0642\u06CC\u0645\u062A\u200C\u0647\u0627: ${money(total)}` + (noPrice ? ` \u2022 ${fmtNum(noPrice)} \u062E\u0631\u06CC\u062F \u0628\u062F\u0648\u0646 \u0642\u06CC\u0645\u062A` : "");
    $("purchase-list").innerHTML = list.length ? list.map(purchaseCard).join("") : '<div class="empty-state">\u062E\u0631\u06CC\u062F\u06CC \u0628\u0627 \u0627\u06CC\u0646 \u0641\u06CC\u0644\u062A\u0631\u0647\u0627 \u067E\u06CC\u062F\u0627 \u0646\u0634\u062F.</div>';
  }
  function renderBars(containerId, entries) {
    const el = $(containerId);
    if (!entries.length) {
      el.innerHTML = '<div class="empty-inline">\u062F\u0627\u062F\u0647\u200C\u0627\u06CC \u0628\u0631\u0627\u06CC \u0646\u0645\u0627\u06CC\u0634 \u0646\u06CC\u0633\u062A.</div>';
      return;
    }
    const sorted = entries.sort((a, b) => b.total - a.total).slice(0, 6);
    const max = Math.max(...sorted.map((e) => e.total), 1);
    el.innerHTML = sorted.map((e) => {
      const pct = Math.max(4, Math.round(e.total / max * 100));
      return `<div class="bar-row">
      <div class="bar-top"><span title="${esc2(e.label)}">${esc2(e.label)}</span><b>${money(e.total)}</b></div>
      <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
    </div>`;
    }).join("");
  }
  function groupSum(items, keyFn, labelFn) {
    const map = /* @__PURE__ */ new Map();
    for (const p of items) {
      const key = keyFn(p);
      const row = map.get(key) || { label: labelFn(p), total: 0, count: 0 };
      row.total += p.totalPrice;
      row.count += 1;
      map.set(key, row);
    }
    return Array.from(map.values());
  }
  function renderDailyChart(priced, range) {
    const el = $("report-days");
    if (!priced.length) {
      el.innerHTML = '<div class="empty-inline" style="width:100%;align-self:center;">\u062F\u0627\u062F\u0647\u200C\u0627\u06CC \u0628\u0631\u0627\u06CC \u0646\u0645\u0627\u06CC\u0634 \u0646\u06CC\u0633\u062A.</div>';
      return;
    }
    let cols = [];
    if (range === "today") {
      cols = [{ label: "\u0627\u0645\u0631\u0648\u0632", value: priced.reduce((s2, p) => s2 + p.totalPrice, 0) }];
    } else if (range === "month") {
      const j = isoToJalali(todayISO());
      const len = jalaliMonthLength(j.jy, j.jm);
      const vals = new Array(len).fill(0);
      for (const p of priced) {
        const pj = isoToJalali(p.date);
        if (pj && pj.jy === j.jy && pj.jm === j.jm) vals[pj.jd - 1] += p.totalPrice;
      }
      cols = vals.map((v, i) => {
        const showLabel = i === 0 || (i + 1) % 5 === 0 || i === len - 1;
        return { label: showLabel ? fmtNum(i + 1) : "\xA0", value: v };
      });
    } else {
      const map = /* @__PURE__ */ new Map();
      for (const p of priced) map.set(p.date, (map.get(p.date) || 0) + p.totalPrice);
      const dates = Array.from(map.keys()).sort().slice(-14);
      cols = dates.map((d) => {
        const parts = String(d).split("-");
        return { label: fmtNum(parts[2]) + "/" + fmtNum(parts[1]), value: map.get(d) || 0 };
      });
    }
    const max = Math.max(...cols.map((c) => c.value), 1);
    el.innerHTML = cols.map((c) => {
      const px = c.value > 0 ? Math.max(3, Math.round(c.value / max * 90)) : 0;
      return `<div class="col-wrap" title="${esc2(fmtNum(c.value))} \u062A\u0648\u0645\u0627\u0646">
      <div class="col" style="height:${px}px"></div>
      <div class="col-lbl">${esc2(c.label)}</div>
    </div>`;
    }).join("");
  }
  function reportBounds(range) {
    if (range === "today") {
      const d = todayISO();
      return { start: d, end: d, label: "\u0627\u0645\u0631\u0648\u0632 (" + formatJalali(d, "long") + ")" };
    }
    if (range === "month") {
      const j = isoToJalali(todayISO());
      return {
        start: periodStartISO("month"),
        end: periodEndISO("month"),
        label: `${jalaliMonthName(j.jm)} ${fmtNum(j.jy)}`
      };
    }
    return { start: null, end: null, label: "\u0647\u0645\u0647 \u062E\u0631\u06CC\u062F\u0647\u0627" };
  }
  function categoryEntries(priced) {
    const budgets = /* @__PURE__ */ new Map();
    for (const c of state.settings.categories) budgets.set(c.name, Number(c.budget) || 0);
    const map = /* @__PURE__ */ new Map();
    for (const p of priced) {
      const key = p.category || "";
      const row = map.get(key) || { label: key || "\u0628\u062F\u0648\u0646 \u062F\u0633\u062A\u0647", total: 0, count: 0, budget: budgets.get(key) || 0 };
      row.total += p.totalPrice;
      row.count += 1;
      map.set(key, row);
    }
    for (const [name, budget] of budgets) {
      if (budget > 0 && !map.has(name)) map.set(name, { label: name, total: 0, count: 0, budget });
    }
    return Array.from(map.values()).filter((r) => r.total > 0 || r.budget > 0).sort((a, b) => b.total - a.total);
  }
  function renderCategoryBars(priced) {
    const el = $("report-categories");
    if (!el) return;
    const rows = categoryEntries(priced);
    if (!rows.length) {
      el.innerHTML = '<div class="empty-inline">\u062F\u0627\u062F\u0647\u200C\u0627\u06CC \u0628\u0631\u0627\u06CC \u0646\u0645\u0627\u06CC\u0634 \u0646\u06CC\u0633\u062A.</div>';
      return;
    }
    const max = Math.max(...rows.map((r) => r.total), 1);
    el.innerHTML = rows.map((r) => {
      const base = r.budget > 0 ? r.budget : max;
      const pct = Math.max(4, Math.min(100, Math.round(r.total / base * 100)));
      const over = r.budget > 0 && r.total > r.budget;
      let sub = "";
      if (r.budget > 0) {
        const left = r.budget - r.total;
        sub = `<div class="bar-sub">\u0628\u0648\u062F\u062C\u0647: ${money(r.budget)} \u2022 ${left >= 0 ? "\u0645\u0627\u0646\u062F\u0647: " + money(left) : "\u0628\u06CC\u0634 \u0627\u0632 \u0628\u0648\u062F\u062C\u0647: " + money(Math.abs(left))}</div>`;
      }
      return `<div class="bar-row">
      <div class="bar-top"><span title="${esc2(r.label)}">${esc2(r.label)}</span><b>${money(r.total)}</b></div>
      <div class="bar-track"><div class="bar-fill${over ? " over" : ""}" style="width:${pct}%"></div></div>
      ${sub}
    </div>`;
    }).join("");
  }
  function renderReports() {
    $$("#report-range .seg-btn").forEach((btn) => btn.classList.toggle("active", btn.dataset.range === state.reportRange));
    const bounds = reportBounds(state.reportRange);
    const start = bounds.start;
    const end = bounds.end;
    const inRange = state.purchases.filter((p) => {
      if (start && p.date < start) return false;
      if (end && p.date > end) return false;
      return true;
    });
    const priced = inRange.filter((p) => p.totalPrice > 0);
    const total = priced.reduce((s2, p) => s2 + p.totalPrice, 0);
    const avg = priced.length ? total / priced.length : 0;
    const noPrice = inRange.filter((p) => !(p.totalPrice > 0)).length;
    $("report-summary").innerHTML = `
    <div class="stat-card"><div class="stat-num">${fmtNum(total)}</div><div class="stat-lbl">\u062C\u0645\u0639 \u0647\u0632\u06CC\u0646\u0647 (\u062A\u0648\u0645\u0627\u0646)</div></div>
    <div class="stat-card"><div class="stat-num">${fmtNum(inRange.length)}</div><div class="stat-lbl">\u062A\u0639\u062F\u0627\u062F \u062E\u0631\u06CC\u062F</div></div>
    <div class="stat-card"><div class="stat-num">${fmtNum(avg)}</div><div class="stat-lbl">\u0645\u06CC\u0627\u0646\u06AF\u06CC\u0646 \u0647\u0631 \u062E\u0631\u06CC\u062F (\u062A\u0648\u0645\u0627\u0646)</div></div>`;
    $("report-note").textContent = noPrice ? `${fmtNum(noPrice)} \u062E\u0631\u06CC\u062F \u0628\u062F\u0648\u0646 \u0642\u06CC\u0645\u062A (\u062F\u0631 \u0627\u0646\u062A\u0638\u0627\u0631 \u062A\u06A9\u0645\u06CC\u0644) \u062F\u0631 \u0627\u06CC\u0646 \u0628\u0627\u0632\u0647 \u0647\u0633\u062A \u0648 \u062F\u0631 \u062C\u0645\u0639 \u0647\u0632\u06CC\u0646\u0647 \u062D\u0633\u0627\u0628 \u0646\u0634\u062F\u0647 \u0627\u0633\u062A.` : "";
    renderCategoryBars(priced);
    renderBars("report-stores", groupSum(priced, (p) => normalizeFa(p.store || "").trim() || "__none", (p) => p.store || "\u0646\u0627\u0645\u0634\u062E\u0635"));
    renderBars("report-codes", groupSum(priced, (p) => normalizeFa(p.requestCode || "").trim() || "__none", (p) => p.requestCode ? "\u06A9\u062F " + p.requestCode : "\u0628\u062F\u0648\u0646 \u06A9\u062F"));
    renderBars("report-items", groupSum(priced, (p) => normalizeFa(p.name).toLowerCase(), (p) => p.name));
    renderDailyChart(priced, state.reportRange);
  }
  function resolveTheme(theme) {
    if (theme === "dark" || theme === "light") return theme;
    try {
      return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    } catch (e) {
      return "light";
    }
  }
  var themeMediaBound = false;
  function applyTheme(theme) {
    state.settings.theme = theme;
    const resolved = resolveTheme(theme);
    document.documentElement.dataset.theme = resolved;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", resolved === "dark" ? "#0b1220" : "#0f766e");
    if (!themeMediaBound && window.matchMedia) {
      themeMediaBound = true;
      try {
        window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
          if ((state.settings.theme || "system") === "system") applyTheme("system");
        });
      } catch (e) {
      }
    }
  }
  function renderCategoryRows(list) {
    const box = $("category-rows");
    if (!box) return;
    const cats = normalizeCategories(list);
    box.innerHTML = cats.map((c, i) => `<div class="cat-row" data-idx="${i}">
    <input class="input cat-name" value="${esc2(c.name)}" placeholder="\u0646\u0627\u0645 \u062F\u0633\u062A\u0647">
    <input class="input cat-budget" type="number" inputmode="numeric" min="0" placeholder="\u0628\u0648\u062F\u062C\u0647 (\u062A\u0648\u0645\u0627\u0646)" value="${c.budget > 0 ? cleanNum(c.budget) : ""}">
    <button type="button" class="icon-btn danger-text cat-remove" data-action="remove-category" data-idx="${i}" aria-label="\u062D\u0630\u0641 \u062F\u0633\u062A\u0647">\u2715</button>
  </div>`).join("");
  }
  function readCategoryRows() {
    const rows = $$("#category-rows .cat-row");
    const out = [];
    for (const row of rows) {
      const nameEl = row.querySelector(".cat-name");
      const budgetEl = row.querySelector(".cat-budget");
      const name = (nameEl && nameEl.value || "").trim();
      const budget = num(budgetEl && budgetEl.value || "");
      if (name) out.push({ name, budget: Math.max(0, Math.round(budget)) });
    }
    return normalizeCategories(out.length ? out : []);
  }
  function addCategoryRow() {
    const input = $("new-category");
    if (!input) return;
    const name = input.value.trim();
    if (!name) {
      showToast("\u0646\u0627\u0645 \u062F\u0633\u062A\u0647 \u062C\u062F\u06CC\u062F \u0631\u0627 \u0628\u0646\u0648\u06CC\u0633\u06CC\u062F.");
      input.focus();
      return;
    }
    const cats = readCategoryRows();
    if (cats.some((c) => c.name === name)) {
      showToast("\u0627\u06CC\u0646 \u062F\u0633\u062A\u0647 \u0627\u0632 \u0642\u0628\u0644 \u0647\u0633\u062A.");
      return;
    }
    cats.push({ name, budget: 0 });
    renderCategoryRows(cats);
    input.value = "";
  }
  function removeCategoryRow(idx) {
    const cats = readCategoryRows();
    if (idx < 0 || idx >= cats.length) return;
    cats.splice(idx, 1);
    renderCategoryRows(cats);
  }
  function refreshCategorySelect(selected) {
    const sel = $("f-category");
    if (!sel) return;
    const names = [];
    const seen = /* @__PURE__ */ new Set();
    const add = (n) => {
      const v = String(n || "").trim();
      if (!v || seen.has(v)) return;
      seen.add(v);
      names.push(v);
    };
    for (const c of state.settings.categories) add(c.name);
    for (const p of state.purchases) add(p.category);
    add(selected);
    sel.innerHTML = '<option value="">\u0628\u062F\u0648\u0646 \u062F\u0633\u062A\u0647</option>' + names.map((n) => `<option value="${esc2(n)}">${esc2(n)}</option>`).join("");
    sel.value = selected && names.includes(selected) ? selected : "";
  }
  function fillSettingsForm() {
    $("set-budget").value = state.settings.budget > 0 ? cleanNum(state.settings.budget) : "";
    $("set-period").value = state.settings.periodStart || "month";
    const warnEl = $("set-warn");
    if (warnEl) warnEl.value = state.settings.warnThreshold > 0 ? String(state.settings.warnThreshold) : "0";
    const themeEl = $("set-theme");
    if (themeEl) themeEl.value = state.settings.theme || "system";
    renderCategoryRows(state.settings.categories);
    const bs = $("backup-status");
    if (bs) bs.textContent = backupStatusText();
    renderSubscriptionUI();
  }
  async function saveSettings() {
    const raw = $("set-budget").value.trim();
    const budget = raw === "" ? 0 : num(raw);
    if (budget < 0) {
      showToast("\u0645\u0628\u0644\u063A \u062A\u0646\u062E\u0648\u0627\u0647 \u0646\u0645\u06CC\u200C\u062A\u0648\u0627\u0646\u062F \u0645\u0646\u0641\u06CC \u0628\u0627\u0634\u062F.");
      return;
    }
    const period = $("set-period").value;
    const allowed = ["month", "monthly", "all"];
    const periodStart = allowed.includes(period) ? period : "month";
    const warnRaw = $("set-warn") ? $("set-warn").value.trim() : "";
    let warn = warnRaw === "" ? 80 : Math.round(num(warnRaw));
    if (!Number.isFinite(warn)) warn = 80;
    warn = Math.min(100, Math.max(0, warn));
    const themeEl = $("set-theme");
    const theme = themeEl && ["system", "light", "dark"].includes(themeEl.value) ? themeEl.value : "system";
    const categories = readCategoryRows();
    await db_default.setSetting("budget", Math.round(budget));
    await db_default.setSetting("periodStart", periodStart);
    await db_default.setSetting("warnThreshold", warn);
    await db_default.setSetting("theme", theme);
    await db_default.setSetting("categories", categories);
    state.settings = {
      ...state.settings,
      budget: Math.round(budget),
      periodStart,
      warnThreshold: warn,
      theme,
      categories,
      lastBackupAt: state.settings.lastBackupAt || ""
    };
    applyTheme(theme);
    renderHeader();
    showToast("\u062A\u0646\u0638\u06CC\u0645\u0627\u062A \u0630\u062E\u06CC\u0631\u0647 \u0634\u062F.");
  }
  var VIEW_SUBTITLES = {
    dashboard: "\u062B\u0628\u062A \u0644\u062D\u0638\u0647\u200C\u0627\u06CC \u062E\u0631\u06CC\u062F",
    list: "\u0647\u0645\u0647 \u062E\u0631\u06CC\u062F\u0647\u0627",
    reports: "\u06AF\u0632\u0627\u0631\u0634 \u0647\u0632\u06CC\u0646\u0647\u200C\u0647\u0627",
    settings: "\u062A\u0646\u0638\u06CC\u0645\u0627\u062A",
    form: "\u062B\u0628\u062A \u062E\u0631\u06CC\u062F"
  };
  function cleanupForm() {
    if (state.listening || state.voiceProcessing) {
      stopSpeech().catch(() => {
      });
    }
    state.voiceSession += 1;
    state.listening = false;
    state.voiceBusy = false;
    state.voiceProcessing = false;
    state.formVoiceActive = false;
    state.lastPartial = "";
    state.formDirty = false;
    state.currentId = null;
    state.draftPhotos = [];
    state.formPhotosLoaded = true;
    state.editingPhotoId = null;
    for (const u2 of state.draftPhotoUrls) URL.revokeObjectURL(u2);
    state.draftPhotoUrls = [];
    if (state.photoModalUrl) {
      URL.revokeObjectURL(state.photoModalUrl);
      state.photoModalUrl = null;
    }
  }
  function switchView(view) {
    if (!$("view-" + view)) return;
    if (state.view === "form" && view !== "form") cleanupForm();
    state.view = view;
    $$(".view").forEach((v) => v.classList.add("hidden"));
    $("view-" + view).classList.remove("hidden");
    $$("#bottom-nav .nav-btn[data-nav]").forEach((btn) => btn.classList.toggle("active", btn.dataset.nav === view));
    $("header-sub").textContent = VIEW_SUBTITLES[view] || "";
    if (view === "dashboard") renderDashboard();
    else if (view === "list") renderList();
    else if (view === "reports") renderReports();
    else if (view === "settings") fillSettingsForm();
    else if (view === "form") $("header-sub").textContent = state.currentId ? "\u0648\u06CC\u0631\u0627\u06CC\u0634 \u062E\u0631\u06CC\u062F" : "\u062B\u0628\u062A \u062E\u0631\u06CC\u062F";
    window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
  }
  function setVal(id, v) {
    $(id).value = v == null ? "" : String(v);
  }
  function markDirty() {
    state.formDirty = true;
  }
  function updateDateButton() {
    const iso = $("f-date").value;
    $("f-date-btn").textContent = iso ? formatJalali(iso, "long") : "\u0627\u0646\u062A\u062E\u0627\u0628 \u062A\u0627\u0631\u06CC\u062E";
  }
  function setFormDate(iso) {
    $("f-date").value = iso;
    state.dateTouched = true;
    updateDateButton();
  }
  function resetVoiceUI() {
    const supported = isSpeechSupported();
    $("mic-btn").classList.remove("listening", "loading");
    $("voice-title").textContent = "\u0628\u0631\u0627\u06CC \u062B\u0628\u062A \u0635\u0648\u062A\u06CC \u0628\u0632\u0646\u06CC\u062F";
    $("voice-hint").textContent = supported ? "\u062F\u06A9\u0645\u0647 \u0631\u0627 \u0628\u0632\u0646\u06CC\u062F\u060C \u0635\u062D\u0628\u062A \u06A9\u0646\u06CC\u062F \u0648 \u062F\u0648\u0628\u0627\u0631\u0647 \u0628\u0632\u0646\u06CC\u062F \u062A\u0627 \u062A\u0645\u0627\u0645 \u0634\u0648\u062F. \u0628\u062F\u0648\u0646 \u0627\u06CC\u0646\u062A\u0631\u0646\u062A \u0648 \u0631\u0648\u06CC \u06AF\u0648\u0634\u06CC." : "\u062B\u0628\u062A \u0635\u0648\u062A\u06CC \u0622\u0641\u0644\u0627\u06CC\u0646 \u062F\u0631 \u0646\u0633\u062E\u0647 \u0627\u0646\u062F\u0631\u0648\u06CC\u062F \u0641\u0639\u0627\u0644 \u0627\u0633\u062A\u061B \u062F\u0631 \u0627\u06CC\u0646\u062C\u0627 \u062C\u0645\u0644\u0647 \u0631\u0627 \u062F\u0631 \u06A9\u0627\u062F\u0631 \u067E\u0627\u06CC\u06CC\u0646 \u0628\u0646\u0648\u06CC\u0633\u06CC\u062F.";
    $("voice-transcript").classList.add("hidden");
    $("voice-transcript").innerHTML = "";
    $("voice-text").value = "";
  }
  function openForm(id, opts = {}) {
    const existing = id ? state.purchases.find((p) => p.id === id) : null;
    const duplicate = !existing && opts.duplicate && typeof opts.duplicate === "object" ? opts.duplicate : null;
    if (id && !existing) {
      showToast("\u062E\u0631\u06CC\u062F \u067E\u06CC\u062F\u0627 \u0646\u0634\u062F.");
      return;
    }
    if (!existing && !canAddPurchase()) {
      state.returnView = state.view || "dashboard";
      openSubscriptionModal("locked");
      return;
    }
    if (state.view !== "form") state.returnView = state.view || "dashboard";
    state.currentId = existing ? existing.id : null;
    state.formDirty = false;
    state.formSource = existing ? existing.source : duplicate ? duplicate.source || "manual" : "manual";
    state.priceMode = null;
    state.voiceSession += 1;
    state.listening = false;
    state.voiceBusy = false;
    state.voiceProcessing = false;
    state.formVoiceActive = false;
    state.lastPartial = "";
    state.dateTouched = !!existing;
    resetOcrState();
    refreshSuggestions();
    const prefill = existing || duplicate;
    if (prefill) {
      setVal("f-name", prefill.name);
      setVal("f-qty", cleanNum(prefill.qty));
      setVal("f-unit", prefill.unit);
      setVal("f-store", prefill.store);
      refreshCategorySelect(prefill.category);
      setVal("f-unitprice", prefill.unitPrice > 0 ? cleanNum(prefill.unitPrice) : "");
      setVal("f-total", prefill.totalPrice > 0 ? cleanNum(prefill.totalPrice) : "");
      setVal("f-code", prefill.requestCode);
      setVal("f-taxid", prefill.taxId);
      setVal("f-note", prefill.note);
      setVal("f-date", existing ? prefill.date || todayISO() : todayISO());
      $("f-status").checked = prefill.status === "done";
      if (prefill.unitPrice > 0) {
        state.priceMode = "unit";
        if (!(prefill.totalPrice > 0)) {
          setVal("f-total", cleanNum(round2(prefill.unitPrice * prefill.qty)));
        }
      } else if (prefill.totalPrice > 0) {
        state.priceMode = "total";
        setVal("f-unitprice", cleanNum(round2(prefill.totalPrice / prefill.qty)));
      }
    } else {
      setVal("f-name", "");
      setVal("f-qty", "1");
      setVal("f-unit", "");
      setVal("f-store", "");
      refreshCategorySelect("");
      setVal("f-unitprice", "");
      setVal("f-total", "");
      setVal("f-code", "");
      setVal("f-taxid", "");
      setVal("f-note", "");
      setVal("f-date", todayISO());
      $("f-status").checked = true;
    }
    $("form-title").textContent = existing ? "\u0648\u06CC\u0631\u0627\u06CC\u0634 \u062E\u0631\u06CC\u062F" : duplicate ? "\u062B\u0628\u062A \u062E\u0631\u06CC\u062F \u062A\u06A9\u0631\u0627\u0631\u06CC" : "\u062B\u0628\u062A \u062E\u0631\u06CC\u062F";
    $("form-delete").classList.toggle("hidden", !existing);
    state.draftPhotos = [];
    state.formPhotosLoaded = !existing;
    renderPhotos();
    resetVoiceUI();
    updateDateButton();
    switchView("form");
    if (existing) {
      ensureDraftPhotos().catch((err) => console.warn("load photos", err));
    }
    if (opts.voice) startVoice();
    if (opts.photo) pickPhotosFlow("invoice", "camera");
  }
  function openDuplicatePurchase(id) {
    const src = state.purchases.find((p) => p.id === id);
    if (!src) {
      showToast("\u062E\u0631\u06CC\u062F \u067E\u06CC\u062F\u0627 \u0646\u0634\u062F.");
      return;
    }
    openForm(null, { duplicate: { ...src } });
  }
  function refreshSuggestions() {
    const fill = (listId, values) => {
      const el = $(listId);
      if (!el) return;
      el.innerHTML = values.map((v) => `<option value="${esc2(v)}"></option>`).join("");
    };
    const uniq = (pick) => {
      const seen = /* @__PURE__ */ new Set();
      const out = [];
      for (const p of state.purchases) {
        const v = String(pick(p) || "").trim();
        const k = normalizeFa(v).toLowerCase();
        if (!v || seen.has(k)) continue;
        seen.add(k);
        out.push(v);
        if (out.length >= 30) break;
      }
      return out;
    };
    fill("store-list", uniq((p) => p.store));
    fill("item-list", uniq((p) => p.name));
  }
  async function completePurchase(id) {
    const p = state.purchases.find((x) => x.id === id);
    if (!p || p.status !== "pending") return;
    const rec = normalizePurchase({ ...p, status: "done", updatedAt: nowIso() });
    await db_default.put("purchases", rec);
    const idx = state.purchases.findIndex((x) => x.id === id);
    if (idx >= 0) state.purchases[idx] = rec;
    showToast("\u062E\u0631\u06CC\u062F \u062A\u06A9\u0645\u06CC\u0644 \u0634\u062F.");
    if (state.view === "dashboard") renderDashboard();
    else if (state.view === "list") renderList();
    else if (state.view === "reports") renderReports();
    refreshChrome();
  }
  function closeForm() {
    if (state.view !== "form") return;
    if (state.formDirty) {
      openConfirm("\u062F\u0648\u0631 \u0631\u06CC\u062E\u062A\u0646 \u062A\u063A\u06CC\u06CC\u0631\u0627\u062A\u061F", "\u062A\u063A\u06CC\u06CC\u0631\u0627\u062A \u0630\u062E\u06CC\u0631\u0647\u200C\u0646\u0634\u062F\u0647 \u0627\u0632 \u0628\u06CC\u0646 \u0645\u06CC\u200C\u0631\u0648\u062F.", "\u062F\u0648\u0631 \u0628\u0631\u06CC\u0632", () => {
        state.formDirty = false;
        switchView(state.returnView || "dashboard");
      });
    } else {
      switchView(state.returnView || "dashboard");
    }
  }
  function onFormInput(e) {
    const id = e.target && e.target.id;
    markDirty();
    if (id === "f-qty") onQtyChange();
    else if (id === "f-unitprice") onUnitPriceInput();
    else if (id === "f-total") onTotalInput();
  }
  function onQtyChange() {
    const qty = inputNum("f-qty");
    if (!(qty > 0)) return;
    const upRaw = $("f-unitprice").value;
    const totalRaw = $("f-total").value;
    if (state.priceMode === "total" && totalRaw !== "") {
      $("f-unitprice").value = cleanNum(round2(num(totalRaw) / qty));
    } else if (state.priceMode === "unit" && upRaw !== "") {
      $("f-total").value = cleanNum(round2(num(upRaw) * qty));
    } else if (upRaw !== "" && totalRaw === "") {
      $("f-total").value = cleanNum(round2(num(upRaw) * qty));
    } else if (totalRaw !== "" && upRaw === "") {
      $("f-unitprice").value = cleanNum(round2(num(totalRaw) / qty));
    }
  }
  function onUnitPriceInput() {
    const raw = $("f-unitprice").value;
    if (raw === "") {
      state.priceMode = $("f-total").value !== "" ? "total" : null;
      return;
    }
    state.priceMode = "unit";
    const qty = inputNum("f-qty");
    if (qty > 0) $("f-total").value = cleanNum(round2(num(raw) * qty));
  }
  function onTotalInput() {
    const raw = $("f-total").value;
    if (raw === "") {
      state.priceMode = $("f-unitprice").value !== "" ? "unit" : null;
      return;
    }
    state.priceMode = "total";
    const qty = inputNum("f-qty");
    if (qty > 0) $("f-unitprice").value = cleanNum(round2(num(raw) / qty));
  }
  async function ensureDraftPhotos() {
    if (state.formPhotosLoaded) return;
    const pid = state.currentId;
    if (!pid) {
      state.formPhotosLoaded = true;
      return;
    }
    const all = await db_default.all("photos");
    if (state.currentId !== pid || state.view !== "form") return;
    const loaded = all.filter((ph) => ph.purchaseId === pid).map((ph) => ({ ...ph, isNew: false }));
    const loadedIds = new Set(loaded.map((ph) => ph.id));
    const newOnes = state.draftPhotos.filter((ph) => ph.isNew && !loadedIds.has(ph.id));
    state.draftPhotos = [...loaded, ...newOnes];
    state.formPhotosLoaded = true;
    renderPhotos();
  }
  function revokeDraftPhotoUrls() {
    for (const u2 of state.draftPhotoUrls) URL.revokeObjectURL(u2);
    state.draftPhotoUrls = [];
  }
  function renderPhotos() {
    revokeDraftPhotoUrls();
    const box = $("photo-preview");
    if (!state.draftPhotos.length) {
      box.innerHTML = '<div class="photo-empty">\u0647\u0646\u0648\u0632 \u0639\u06A9\u0633\u06CC \u0627\u0636\u0627\u0641\u0647 \u0646\u0634\u062F\u0647 \u0627\u0633\u062A.</div>';
      return;
    }
    box.innerHTML = state.draftPhotos.map((ph) => {
      const url = URL.createObjectURL(ph.blob);
      state.draftPhotoUrls.push(url);
      const label = ph.kind === "receipt" ? "\u0641\u06CC\u0634" : "\u0641\u0627\u06A9\u062A\u0648\u0631";
      return `<div class="photo-thumb">
      <img src="${url}" alt="${label} \u062E\u0631\u06CC\u062F" data-action="open-photo" data-id="${esc2(ph.id)}">
      <span class="kind-badge">${label}</span>
      <button type="button" class="rm" data-action="remove-photo" data-id="${esc2(ph.id)}" aria-label="\u062D\u0630\u0641 \u0639\u06A9\u0633">\u2715</button>
    </div>`;
    }).join("");
  }
  function addDraftPhoto(kind, blob) {
    const ph = {
      id: newId("ph"),
      kind: kind === "receipt" ? "receipt" : "invoice",
      blob,
      createdAt: nowIso(),
      isNew: true
    };
    state.draftPhotos.push(ph);
    if (!state.currentId && state.formSource === "manual") state.formSource = "photo";
    markDirty();
    renderPhotos();
    return ph;
  }
  function removeDraftPhoto(id) {
    if (state.ocrPhotoId === id) resetOcrState();
    const before = state.draftPhotos.length;
    state.draftPhotos = state.draftPhotos.filter((ph) => ph.id !== id);
    if (state.draftPhotos.length !== before) {
      renderPhotos();
      markDirty();
    }
  }
  function resetOcrState() {
    state.ocrRequestId += 1;
    state.ocrBusy = false;
    state.ocrSuggestion = null;
    state.ocrPhotoId = null;
    renderOcrCard();
  }
  function dismissOcr() {
    state.ocrRequestId += 1;
    state.ocrBusy = false;
    state.ocrSuggestion = null;
    state.ocrPhotoId = null;
    renderOcrCard();
  }
  function ocrConflicts(info) {
    const conflicts = [];
    const curTotal = inputNum("f-total");
    if (info.total > 0 && curTotal > 0 && Math.round(curTotal) !== Math.round(info.total)) conflicts.push("\u0645\u0628\u0644\u063A");
    const curStore = $("f-store").value.trim();
    if (info.store && curStore && normalizeFa(curStore) !== normalizeFa(info.store)) conflicts.push("\u0641\u0631\u0648\u0634\u06AF\u0627\u0647");
    const curDate = $("f-date").value;
    if (info.date && curDate && state.dateTouched && curDate !== info.date) conflicts.push("\u062A\u0627\u0631\u06CC\u062E");
    return conflicts;
  }
  function renderOcrCard() {
    const card = $("ocr-card");
    if (!card) return;
    if (!state.ocrBusy && !state.ocrSuggestion) {
      card.classList.add("hidden");
      card.innerHTML = "";
      return;
    }
    card.classList.remove("hidden");
    if (state.ocrBusy) {
      card.innerHTML = `<div class="ocr-head"><span>\u062E\u0648\u0627\u0646\u062F\u0646 \u0639\u06A9\u0633</span></div>
      <div class="ocr-loading"><span class="spinner" aria-hidden="true"></span><span>\u062F\u0631 \u062D\u0627\u0644 \u062E\u0648\u0627\u0646\u062F\u0646 \u0645\u062A\u0646 \u0639\u06A9\u0633... \u0645\u0645\u06A9\u0646 \u0627\u0633\u062A \u0686\u0646\u062F \u062B\u0627\u0646\u06CC\u0647 \u0637\u0648\u0644 \u0628\u06A9\u0634\u062F. \u0645\u06CC\u200C\u062A\u0648\u0627\u0646\u06CC\u062F \u0641\u06CC\u0644\u062F\u0647\u0627 \u0631\u0627 \u062F\u0633\u062A\u06CC \u067E\u0631 \u06A9\u0646\u06CC\u062F.</span></div>`;
      return;
    }
    const info = state.ocrSuggestion;
    if (!info) {
      card.classList.add("hidden");
      card.innerHTML = "";
      return;
    }
    if (info.empty) {
      card.innerHTML = `<div class="ocr-head"><span>\u062E\u0648\u0627\u0646\u062F\u0646 \u0639\u06A9\u0633 \u0646\u062A\u06CC\u062C\u0647\u200C\u0627\u06CC \u0646\u062F\u0627\u0634\u062A</span></div>
      <div class="ocr-note">${esc2(info.error || "\u0645\u0628\u0644\u063A\u060C \u0641\u0631\u0648\u0634\u06AF\u0627\u0647 \u06CC\u0627 \u062A\u0627\u0631\u06CC\u062E\u06CC \u062F\u0631 \u0627\u06CC\u0646 \u0639\u06A9\u0633 \u062A\u0634\u062E\u06CC\u0635 \u062F\u0627\u062F\u0647 \u0646\u0634\u062F. \u0645\u06CC\u200C\u062A\u0648\u0627\u0646\u06CC\u062F \u0628\u0627 \u0646\u0648\u0631 \u0628\u0647\u062A\u0631 \u062F\u0648\u0628\u0627\u0631\u0647 \u0639\u06A9\u0633 \u0628\u06AF\u06CC\u0631\u06CC\u062F \u06CC\u0627 \u0641\u06CC\u0644\u062F\u0647\u0627 \u0631\u0627 \u062F\u0633\u062A\u06CC \u067E\u0631 \u06A9\u0646\u06CC\u062F.")}</div>
      <div class="ocr-actions"><button type="button" class="btn small" data-action="dismiss-ocr">\u0628\u0633\u062A\u0646</button></div>`;
      return;
    }
    const rows = [];
    if (info.total > 0) rows.push(`<div class="ocr-row"><span class="lbl">\u0645\u0628\u0644\u063A \u06A9\u0644 (\u062A\u0648\u0645\u0627\u0646)</span><span class="val">${esc2(fmtNum(info.total))} \u062A\u0648\u0645\u0627\u0646</span></div>`);
    if (info.store) rows.push(`<div class="ocr-row"><span class="lbl">\u0641\u0631\u0648\u0634\u06AF\u0627\u0647</span><span class="val">${esc2(info.store)}</span></div>`);
    if (info.date) rows.push(`<div class="ocr-row"><span class="lbl">\u062A\u0627\u0631\u06CC\u062E \u062E\u0631\u06CC\u062F (\u0634\u0645\u0633\u06CC)</span><span class="val">${esc2(formatJalali(info.date, "long"))}</span></div>`);
    const notes = [];
    if (info.rialConverted && info.total > 0) notes.push(`\u0645\u0628\u0644\u063A \u062F\u0631 \u0639\u06A9\u0633 ${esc2(fmtNum(info.originalAmount))} \u0631\u06CC\u0627\u0644 \u0628\u0648\u062F\u061B \u0628\u0647 \u062A\u0648\u0645\u0627\u0646 \u062A\u0628\u062F\u06CC\u0644 \u0634\u062F.`);
    if (info.dateNote) notes.push(esc2(info.dateNote));
    if (info.amountLabel === "\u0628\u0632\u0631\u06AF\u200C\u062A\u0631\u06CC\u0646 \u0645\u0628\u0644\u063A") notes.push("\u0628\u0631\u0686\u0633\u0628 \u0645\u0628\u0644\u063A \u062F\u0631 \u0639\u06A9\u0633 \u067E\u06CC\u062F\u0627 \u0646\u0634\u062F\u061B \u0628\u0632\u0631\u06AF\u200C\u062A\u0631\u06CC\u0646 \u0639\u062F\u062F \u0645\u0639\u062A\u0628\u0631 \u067E\u06CC\u0634\u0646\u0647\u0627\u062F \u0634\u062F\u0647 \u0627\u0633\u062A.");
    else if (info.amountLabel) notes.push(`\u0628\u0631\u0686\u0633\u0628 \u0645\u0628\u0644\u063A \u062F\u0631 \u0639\u06A9\u0633: \xAB${esc2(info.amountLabel)}\xBB`);
    const conflicts = ocrConflicts(info);
    const hasHeader = info.total > 0 || !!info.store || !!info.date;
    const items = Array.isArray(info.items) ? info.items : [];
    const itemsHtml = items.length ? `<div class="ocr-items">
      <div class="ocr-items-head">\u0627\u0642\u0644\u0627\u0645 \u062E\u0648\u0627\u0646\u062F\u0647\u200C\u0634\u062F\u0647 \u0627\u0632 \u0641\u0627\u06A9\u062A\u0648\u0631 (${fmtNum(items.length)} \u0645\u0648\u0631\u062F) \u2014 \u0647\u0631 \u06A9\u062F\u0627\u0645 \u0631\u0627 \u062E\u0648\u0627\u0633\u062A\u06CC\u062F \u0627\u0646\u062A\u062E\u0627\u0628 \u06A9\u0646\u06CC\u062F \u0648 \u0628\u0647\u200C\u0639\u0646\u0648\u0627\u0646 \u062E\u0631\u06CC\u062F \u062C\u062F\u0627\u06AF\u0627\u0646\u0647 \u062B\u0628\u062A \u06A9\u0646\u06CC\u062F:</div>
      ${items.map((it, i) => `<label class="ocr-item">
        <input type="checkbox" class="ocr-item-check" data-idx="${i}" checked>
        <span class="ocr-item-name">${esc2(it.name)}</span>
        <span class="ocr-item-meta">${esc2(fmtNum(it.qty))}${it.unit ? " " + esc2(it.unit) : ""} \xD7 ${esc2(fmtNum(it.unitPrice))} = <b>${esc2(money(it.totalPrice))}</b></span>
      </label>`).join("")}
      <div class="ocr-actions" style="margin-top:6px;">
        <button type="button" class="btn small" data-action="apply-ocr-items">\u062B\u0628\u062A \u0627\u0642\u0644\u0627\u0645 \u0627\u0646\u062A\u062E\u0627\u0628\u200C\u0634\u062F\u0647 \u0628\u0647\u200C\u0639\u0646\u0648\u0627\u0646 \u062E\u0631\u06CC\u062F</button>
      </div>
    </div>` : "";
    card.innerHTML = `<div class="ocr-head"><span>\u067E\u06CC\u0634\u0646\u0647\u0627\u062F \u0627\u0632 \u0639\u06A9\u0633</span><span>\u{1F4F7}</span></div>
    <div class="ocr-rows">${rows.join("")}</div>
    ${notes.length ? `<div class="ocr-note">${notes.join("<br>")}</div>` : ""}
    ${conflicts.length ? `<label class="ocr-replace"><input type="checkbox" id="ocr-replace"><span>\u062C\u0627\u06CC\u06AF\u0632\u06CC\u0646\u06CC \u0645\u0642\u0627\u062F\u06CC\u0631 \u0641\u0639\u0644\u06CC \u0641\u0631\u0645 (${esc2(conflicts.join("\u060C "))})</span></label>` : ""}
    ${hasHeader ? `<div class="ocr-actions">
      <button type="button" class="btn small primary" data-action="apply-ocr">\u0627\u0639\u0645\u0627\u0644 \u062F\u0631 \u0641\u0631\u0645</button>
      <button type="button" class="btn small" data-action="dismiss-ocr">\u0646\u0627\u062F\u06CC\u062F\u0647 \u06AF\u0631\u0641\u062A\u0646</button>
    </div>
    <div class="ocr-note">\u067E\u0633 \u0627\u0632 \u0627\u0639\u0645\u0627\u0644\u060C \u0645\u06CC\u200C\u062A\u0648\u0627\u0646\u06CC\u062F \u0641\u06CC\u0644\u062F\u0647\u0627 \u0631\u0627 \u0627\u0635\u0644\u0627\u062D \u06A9\u0646\u06CC\u062F. \u062E\u0631\u06CC\u062F \u0641\u0642\u0637 \u0628\u0627 \u062F\u06A9\u0645\u0647 \xAB\u0630\u062E\u06CC\u0631\u0647 \u062E\u0631\u06CC\u062F\xBB \u062B\u0628\u062A \u0645\u06CC\u200C\u0634\u0648\u062F.</div>` : ""}
    ${itemsHtml}
    ${info.rawText ? `<details class="ocr-raw"><summary>\u0645\u062A\u0646 \u062E\u0648\u0627\u0646\u062F\u0647\u200C\u0634\u062F\u0647 \u0627\u0632 \u0639\u06A9\u0633</summary><pre>${esc2(info.rawText.slice(0, 1200))}</pre></details>` : ""}`;
  }
  async function readPhotoForSuggestion(photo) {
    state.ocrRequestId += 1;
    const requestId = state.ocrRequestId;
    state.ocrPhotoId = photo.id;
    state.ocrSuggestion = null;
    state.ocrBusy = true;
    renderOcrCard();
    if (!isOcrSupported()) {
      state.ocrBusy = false;
      state.ocrPhotoId = null;
      renderOcrCard();
      return;
    }
    try {
      const dataUrl = await blobToDataURL(photo.blob);
      const text = await recognizeReceiptImage(dataUrl);
      if (requestId !== state.ocrRequestId || state.view !== "form") return;
      if (!state.draftPhotos.some((ph) => ph.id === photo.id)) {
        state.ocrBusy = false;
        state.ocrSuggestion = null;
        renderOcrCard();
        return;
      }
      const info = extractReceiptInfo(text);
      const items = extractReceiptItems(text);
      const empty = !(info.total > 0) && !info.store && !info.date && !items.length;
      state.ocrBusy = false;
      state.ocrSuggestion = { ...info, items, empty, photoId: photo.id };
      renderOcrCard();
      const card = $("ocr-card");
      if (card && typeof card.scrollIntoView === "function") {
        try {
          card.scrollIntoView({ block: "nearest", behavior: "smooth" });
        } catch (e) {
        }
      }
      if (empty) showToast("\u0627\u0632 \u0627\u06CC\u0646 \u0639\u06A9\u0633 \u0645\u0628\u0644\u063A\u060C \u0641\u0631\u0648\u0634\u06AF\u0627\u0647 \u06CC\u0627 \u062A\u0627\u0631\u06CC\u062E \u062A\u0634\u062E\u06CC\u0635 \u062F\u0627\u062F\u0647 \u0646\u0634\u062F.");
    } catch (err) {
      if (requestId !== state.ocrRequestId || state.view !== "form") return;
      state.ocrBusy = false;
      state.ocrSuggestion = {
        empty: true,
        photoId: photo.id,
        rawText: "",
        error: "\u062E\u0648\u0627\u0646\u062F\u0646 \u0645\u062A\u0646 \u0639\u06A9\u0633 \u0645\u0645\u06A9\u0646 \u0646\u0634\u062F: " + (err && err.message ? err.message : "\u062E\u0637\u0627\u06CC \u0646\u0627\u0645\u0634\u062E\u0635")
      };
      renderOcrCard();
    }
  }
  function applyOcrSuggestion() {
    const info = state.ocrSuggestion;
    if (!info || info.empty) return;
    const replaceBox = $("ocr-replace");
    const replace = !!(replaceBox && replaceBox.checked);
    let applied = 0;
    let skipped = 0;
    if (info.total > 0) {
      const cur = inputNum("f-total");
      if (replace || !(cur > 0)) {
        $("f-total").value = cleanNum(info.total);
        state.priceMode = "total";
        onTotalInput();
        applied += 1;
      } else if (Math.round(cur) !== Math.round(info.total)) skipped += 1;
    }
    if (info.store) {
      const cur = $("f-store").value.trim();
      if (replace || !cur) {
        $("f-store").value = info.store;
        applied += 1;
      } else if (normalizeFa(cur) !== normalizeFa(info.store)) skipped += 1;
    }
    if (info.date) {
      const cur = $("f-date").value;
      if (replace || !state.dateTouched || !cur) {
        setFormDate(info.date);
        applied += 1;
      } else if (cur !== info.date) skipped += 1;
    }
    if (!applied && !skipped) {
      showToast("\u0645\u0648\u0631\u062F\u06CC \u0628\u0631\u0627\u06CC \u0627\u0639\u0645\u0627\u0644 \u0646\u06CC\u0633\u062A.");
      return;
    }
    if (applied) markDirty();
    if (skipped > 0) {
      showToast(applied ? "\u0628\u062E\u0634\u06CC \u0627\u0632 \u067E\u06CC\u0634\u0646\u0647\u0627\u062F\u0647\u0627 \u0627\u0639\u0645\u0627\u0644 \u0634\u062F. \u0628\u0631\u0627\u06CC \u062C\u0627\u06CC\u06AF\u0632\u06CC\u0646\u06CC \u0645\u0642\u0627\u062F\u06CC\u0631 \u0642\u0628\u0644\u06CC\u060C \u06AF\u0632\u06CC\u0646\u0647 \u062C\u0627\u06CC\u06AF\u0632\u06CC\u0646\u06CC \u0631\u0627 \u0641\u0639\u0627\u0644 \u06A9\u0646\u06CC\u062F." : "\u0641\u06CC\u0644\u062F\u0647\u0627\u06CC \u0645\u0631\u062A\u0628\u0637 \u0627\u0632 \u0642\u0628\u0644 \u067E\u0631 \u0647\u0633\u062A\u0646\u062F. \u0628\u0631\u0627\u06CC \u062C\u0627\u06CC\u06AF\u0632\u06CC\u0646\u06CC\u060C \u06AF\u0632\u06CC\u0646\u0647 \u062C\u0627\u06CC\u06AF\u0632\u06CC\u0646\u06CC \u0631\u0627 \u0641\u0639\u0627\u0644 \u06A9\u0646\u06CC\u062F \u0648 \u062F\u0648\u0628\u0627\u0631\u0647 \u0627\u0639\u0645\u0627\u0644 \u06A9\u0646\u06CC\u062F.");
      if (applied) renderOcrCard();
      return;
    }
    state.ocrSuggestion = null;
    state.ocrPhotoId = null;
    renderOcrCard();
    showToast("\u067E\u06CC\u0634\u0646\u0647\u0627\u062F\u0647\u0627\u06CC \u0639\u06A9\u0633 \u062F\u0631 \u0641\u0631\u0645 \u0642\u0631\u0627\u0631 \u06AF\u0631\u0641\u062A\u061B \u0644\u0637\u0641\u0627\u064B \u0628\u0631\u0631\u0633\u06CC \u0648 \u062F\u0631 \u0635\u0648\u0631\u062A \u0646\u06CC\u0627\u0632 \u0627\u0635\u0644\u0627\u062D \u06A9\u0646\u06CC\u062F.");
  }
  async function applyOcrItems() {
    const info = state.ocrSuggestion;
    if (!info || !Array.isArray(info.items) || !info.items.length) return;
    const chosen = [];
    $$(".ocr-item-check").forEach((box) => {
      const idx = Number(box.dataset.idx);
      if (box.checked && info.items[idx]) chosen.push(info.items[idx]);
    });
    if (!chosen.length) {
      showToast("\u062D\u062F\u0627\u0642\u0644 \u06CC\u06A9 \u0642\u0644\u0645 \u0631\u0627 \u0627\u0646\u062A\u062E\u0627\u0628 \u06A9\u0646\u06CC\u062F.");
      return;
    }
    try {
      const now = nowIso();
      const editingExisting = !!state.currentId;
      const attachPhotos = !editingExisting && state.draftPhotos.length > 0;
      const photos = attachPhotos ? state.draftPhotos.map((ph) => ({ ...ph })) : [];
      const store = info.store || ($("f-store") ? $("f-store").value.trim() : "");
      const date = info.date || ($("f-date") ? $("f-date").value : "") || todayISO();
      const category = $("f-category") ? $("f-category").value.trim() : "";
      const taxId = $("f-taxid") ? cleanTaxId($("f-taxid").value) : "";
      const status = $("f-status") && !$("f-status").checked ? "pending" : "done";
      const saved = [];
      for (let i = 0; i < chosen.length; i += 1) {
        const it = chosen[i];
        const rec = normalizePurchase({
          id: newId("p"),
          name: it.name,
          qty: it.qty,
          unit: it.unit || "",
          store,
          category,
          taxId,
          unitPrice: it.unitPrice,
          totalPrice: it.totalPrice,
          date,
          status,
          source: "photo",
          photoCount: i === 0 ? photos.length : 0,
          note: "\u0627\u0632 \u0627\u0642\u0644\u0627\u0645 \u0641\u0627\u06A9\u062A\u0648\u0631 \u062E\u0648\u0627\u0646\u062F\u0647\u200C\u0634\u062F\u0647",
          createdAt: now,
          updatedAt: now
        });
        await db_default.put("purchases", rec);
        saved.push(rec);
      }
      if (photos.length) {
        const firstId = saved[0].id;
        for (const ph of photos) {
          await db_default.put("photos", {
            id: ph.id,
            purchaseId: firstId,
            kind: ph.kind === "receipt" ? "receipt" : "invoice",
            blob: ph.blob,
            createdAt: ph.createdAt || now
          });
        }
      }
      state.purchases.push(...saved);
      sortPurchases();
      refreshSuggestions();
      resetOcrState();
      if (attachPhotos) {
        state.draftPhotos = [];
        renderPhotos();
      }
      refreshChrome();
      showToast(`${fmtNum(saved.length)} \u0642\u0644\u0645 \u0628\u0647\u200C\u0639\u0646\u0648\u0627\u0646 \u062E\u0631\u06CC\u062F \u062B\u0628\u062A \u0634\u062F.`);
      if (!editingExisting) {
        state.formDirty = false;
        state.draftPhotos = [];
        switchView("list");
      }
    } catch (err) {
      console.error("ocr items save failed", err);
      showToast("\u062B\u0628\u062A \u0627\u0642\u0644\u0627\u0645 \u0645\u0645\u06A9\u0646 \u0646\u0634\u062F.");
    }
  }
  function openPhotoModal(id) {
    const ph = state.draftPhotos.find((p) => p.id === id);
    if (!ph) return;
    if (state.photoModalUrl) URL.revokeObjectURL(state.photoModalUrl);
    state.photoModalUrl = URL.createObjectURL(ph.blob);
    state.editingPhotoId = id;
    $("photo-modal-img").src = state.photoModalUrl;
    $("photo-kind-edit").value = ph.kind === "receipt" ? "receipt" : "invoice";
    $("photo-modal-title").textContent = ph.kind === "receipt" ? "\u0641\u06CC\u0634 \u062E\u0631\u06CC\u062F" : "\u0641\u0627\u06A9\u062A\u0648\u0631 \u062E\u0631\u06CC\u062F";
    openModal("modal-photo");
  }
  function onPhotoKindChange() {
    const ph = state.draftPhotos.find((p) => p.id === state.editingPhotoId);
    if (!ph) return;
    ph.kind = $("photo-kind-edit").value === "receipt" ? "receipt" : "invoice";
    $("photo-modal-title").textContent = ph.kind === "receipt" ? "\u0641\u06CC\u0634 \u062E\u0631\u06CC\u062F" : "\u0641\u0627\u06A9\u062A\u0648\u0631 \u062E\u0631\u06CC\u062F";
    renderPhotos();
    markDirty();
  }
  function deletePhotoFromModal() {
    const id = state.editingPhotoId;
    if (id) removeDraftPhoto(id);
    closeModalEl($("modal-photo"));
  }
  async function pickPhotosFlow(kind, source) {
    const safeKind = kind === "receipt" ? "receipt" : "invoice";
    if (!isNativePlatform()) {
      state.pendingPhotoKind = safeKind;
      state.pendingPhotoSource = source;
      const input = source === "camera" ? $("file-camera") : $("file-gallery");
      input.value = "";
      input.click();
      return;
    }
    if (state.photoBusy) return;
    state.photoBusy = true;
    try {
      const blobs = await pickNativePhotos(source);
      let added = 0;
      let ocrTarget = null;
      for (const b of blobs) {
        try {
          const compressed = await compressImage(b);
          const ph = addDraftPhoto(safeKind, compressed);
          if (!ocrTarget) ocrTarget = ph;
          added += 1;
        } catch (err) {
          console.warn("compress photo failed", err);
        }
      }
      if (added) {
        showToast(`${fmtNum(added)} \u0639\u06A9\u0633 \u0627\u0636\u0627\u0641\u0647 \u0634\u062F.`);
        if (ocrTarget) readPhotoForSuggestion(ocrTarget);
      } else if (source === "gallery") {
        showToast("\u0639\u06A9\u0633\u06CC \u0627\u0646\u062A\u062E\u0627\u0628 \u0646\u0634\u062F.");
      }
    } catch (err) {
      if (!isCancelError(err)) showToast("\u06AF\u0631\u0641\u062A\u0646 \u0639\u06A9\u0633 \u0627\u0646\u062C\u0627\u0645 \u0646\u0634\u062F: " + (err && err.message ? err.message : "\u062E\u0637\u0627\u06CC \u0646\u0627\u0645\u0634\u062E\u0635"));
    } finally {
      state.photoBusy = false;
    }
  }
  async function onPhotoInputChange(e) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;
    let added = 0;
    for (const file of files) {
      if (!file.type || !file.type.startsWith("image/")) continue;
      try {
        const compressed = await compressImage(file);
        addDraftPhoto(state.pendingPhotoKind, compressed);
        added += 1;
      } catch (err) {
        console.warn("read photo failed", err);
      }
    }
    if (added) showToast(`${fmtNum(added)} \u0639\u06A9\u0633 \u0627\u0636\u0627\u0641\u0647 \u0634\u062F.`);
    else showToast("\u062E\u0648\u0627\u0646\u062F\u0646 \u0639\u06A9\u0633 \u0645\u0645\u06A9\u0646 \u0646\u0634\u062F.");
  }
  function updateVoiceUI(mode, title, hint) {
    const mic = $("mic-btn");
    mic.classList.toggle("listening", mode === "listening");
    mic.classList.toggle("loading", mode === "preparing" || mode === "processing");
    if (title) $("voice-title").textContent = title;
    if (hint) $("voice-hint").textContent = hint;
  }
  function speechErrorMessage(err) {
    const raw = String(err && err.message ? err.message : err || "").trim();
    const low = raw.toLowerCase();
    if (low.includes("permission") || low.includes("denied") || low.includes("\u0645\u062C\u0648\u0632")) {
      return "\u0627\u062C\u0627\u0632\u0647 \u062F\u0633\u062A\u0631\u0633\u06CC \u0628\u0647 \u0645\u06CC\u06A9\u0631\u0648\u0641\u0648\u0646 \u062F\u0627\u062F\u0647 \u0646\u0634\u062F. \u062F\u0631 \u062A\u0646\u0638\u06CC\u0645\u0627\u062A \u06AF\u0648\u0634\u06CC \u0627\u062C\u0627\u0632\u0647 \u0645\u06CC\u06A9\u0631\u0648\u0641\u0648\u0646 \u0631\u0627 \u0641\u0639\u0627\u0644 \u06A9\u0646\u06CC\u062F.";
    }
    return raw || "\u062E\u0637\u0627\u06CC \u0646\u0627\u0645\u0634\u062E\u0635";
  }
  var speechHandlers = {
    onPartial(text) {
      if (!state.formVoiceActive) return;
      state.lastPartial = text;
      const box = $("voice-transcript");
      box.classList.remove("hidden");
      box.innerHTML = "<b>\u0634\u0646\u06CC\u062F\u0647 \u0634\u062F:</b> " + esc2(text);
      if (state.listening) $("voice-title").textContent = "\u062F\u0631 \u062D\u0627\u0644 \u06AF\u0648\u0634 \u062F\u0627\u062F\u0646...";
    },
    onResult(text) {
      if (!state.formVoiceActive) return;
      finishVoice(text);
    },
    onError(message) {
      if (!state.formVoiceActive) return;
      state.listening = false;
      state.voiceBusy = false;
      state.voiceProcessing = false;
      state.formVoiceActive = false;
      updateVoiceUI("idle", "\u062B\u0628\u062A \u0635\u0648\u062A\u06CC \u0627\u0646\u062C\u0627\u0645 \u0646\u0634\u062F", "\u062F\u0648\u0628\u0627\u0631\u0647 \u0627\u0645\u062A\u062D\u0627\u0646 \u06A9\u0646\u06CC\u062F \u06CC\u0627 \u062C\u0645\u0644\u0647 \u0631\u0627 \u062A\u0627\u06CC\u067E \u06A9\u0646\u06CC\u062F.");
      showToast("\u062E\u0637\u0627\u06CC \u062B\u0628\u062A \u0635\u0648\u062A\u06CC: " + speechErrorMessage(message));
    }
  };
  async function toggleVoice() {
    if (state.listening) {
      await stopVoice();
      return;
    }
    if (state.voiceBusy || state.voiceProcessing) return;
    await startVoice();
  }
  async function startVoice() {
    if (!isSpeechSupported()) {
      showToast("\u062B\u0628\u062A \u0635\u0648\u062A\u06CC \u0622\u0641\u0644\u0627\u06CC\u0646 \u0641\u0642\u0637 \u062F\u0631 \u0646\u0633\u062E\u0647 \u0627\u0646\u062F\u0631\u0648\u06CC\u062F \u0641\u0639\u0627\u0644 \u0627\u0633\u062A. \u062C\u0645\u0644\u0647 \u0631\u0627 \u062F\u0631 \u06A9\u0627\u062F\u0631 \u067E\u0627\u06CC\u06CC\u0646 \u062A\u0627\u06CC\u067E \u06A9\u0646\u06CC\u062F.");
      $("voice-text").focus();
      return;
    }
    if (state.listening || state.voiceBusy) return;
    const session = state.voiceSession;
    state.voiceBusy = true;
    state.formVoiceActive = true;
    state.lastPartial = "";
    $("voice-transcript").classList.add("hidden");
    $("voice-transcript").innerHTML = "";
    updateVoiceUI("preparing", "\u062F\u0631 \u062D\u0627\u0644 \u0622\u0645\u0627\u062F\u0647\u200C\u0633\u0627\u0632\u06CC \u062A\u0634\u062E\u06CC\u0635 \u06AF\u0641\u062A\u0627\u0631 \u0622\u0641\u0644\u0627\u06CC\u0646...", "\u0628\u0627\u0631 \u0627\u0648\u0644 \u0645\u0645\u06A9\u0646 \u0627\u0633\u062A \u0686\u0646\u062F \u062B\u0627\u0646\u06CC\u0647 \u0637\u0648\u0644 \u0628\u06A9\u0634\u062F.");
    try {
      await prepareSpeech();
      if (session !== state.voiceSession || state.view !== "form") {
        state.voiceBusy = false;
        return;
      }
      updateVoiceUI("preparing", "\u062F\u0631 \u062D\u0627\u0644 \u0628\u0627\u0632 \u06A9\u0631\u062F\u0646 \u0645\u06CC\u06A9\u0631\u0648\u0641\u0648\u0646...", "\u0627\u06AF\u0631 \u0627\u062C\u0627\u0632\u0647 \u062E\u0648\u0627\u0633\u062A\u0647 \u0634\u062F\u060C \u0627\u062C\u0627\u0632\u0647 \u0628\u062F\u0647\u06CC\u062F.");
      await startSpeech();
      if (session !== state.voiceSession || state.view !== "form") {
        stopSpeech().catch(() => {
        });
        state.voiceBusy = false;
        return;
      }
      state.voiceBusy = false;
      state.listening = true;
      updateVoiceUI("listening", "\u062F\u0631 \u062D\u0627\u0644 \u06AF\u0648\u0634 \u062F\u0627\u062F\u0646...", "\u0635\u062D\u0628\u062A \u06A9\u0646\u06CC\u062F\u061B \u0628\u0631\u0627\u06CC \u067E\u0627\u06CC\u0627\u0646 \u062F\u0648\u0628\u0627\u0631\u0647 \u062F\u06A9\u0645\u0647 \u0631\u0627 \u0628\u0632\u0646\u06CC\u062F.");
    } catch (err) {
      state.voiceBusy = false;
      state.listening = false;
      state.voiceProcessing = false;
      state.formVoiceActive = false;
      const msg = speechErrorMessage(err);
      updateVoiceUI("idle", "\u0634\u0631\u0648\u0639 \u062B\u0628\u062A \u0635\u0648\u062A\u06CC \u0645\u0645\u06A9\u0646 \u0646\u0634\u062F", msg);
      showToast("\u0634\u0631\u0648\u0639 \u062B\u0628\u062A \u0635\u0648\u062A\u06CC \u0645\u0645\u06A9\u0646 \u0646\u0634\u062F: " + msg);
    }
  }
  async function stopVoice() {
    if (!state.listening) return;
    state.listening = false;
    state.voiceProcessing = true;
    updateVoiceUI("processing", "\u062F\u0631 \u062D\u0627\u0644 \u067E\u0631\u062F\u0627\u0632\u0634...", "\u0644\u062D\u0638\u0647\u200C\u0627\u06CC \u0635\u0628\u0631 \u06A9\u0646\u06CC\u062F.");
    try {
      await stopSpeech();
    } catch (err) {
      state.voiceProcessing = false;
      state.formVoiceActive = false;
      updateVoiceUI("idle", "\u067E\u0631\u062F\u0627\u0632\u0634 \u0635\u062F\u0627 \u0645\u0645\u06A9\u0646 \u0646\u0634\u062F", "\u062F\u0648\u0628\u0627\u0631\u0647 \u0627\u0645\u062A\u062D\u0627\u0646 \u06A9\u0646\u06CC\u062F \u06CC\u0627 \u062C\u0645\u0644\u0647 \u0631\u0627 \u062A\u0627\u06CC\u067E \u06A9\u0646\u06CC\u062F.");
      showToast("\u067E\u0631\u062F\u0627\u0632\u0634 \u0635\u062F\u0627 \u0645\u0645\u06A9\u0646 \u0646\u0634\u062F: " + speechErrorMessage(err));
      return;
    }
    const session = state.voiceSession;
    setTimeout(() => {
      if (state.voiceProcessing && state.voiceSession === session && state.formVoiceActive) {
        finishVoice(state.lastPartial || "");
      }
    }, 5e3);
  }
  function finishVoice(text) {
    const recognized = String(text || "").trim() || String(state.lastPartial || "").trim();
    state.listening = false;
    state.voiceBusy = false;
    state.voiceProcessing = false;
    state.formVoiceActive = false;
    $("mic-btn").classList.remove("listening", "loading");
    if (!recognized) {
      updateVoiceUI("idle", "\u0635\u062F\u0627\u06CC\u06CC \u062A\u0634\u062E\u06CC\u0635 \u062F\u0627\u062F\u0647 \u0646\u0634\u062F", "\u062F\u0648\u0628\u0627\u0631\u0647 \u0627\u0645\u062A\u062D\u0627\u0646 \u06A9\u0646\u06CC\u062F \u06CC\u0627 \u062C\u0645\u0644\u0647 \u0631\u0627 \u062A\u0627\u06CC\u067E \u06A9\u0646\u06CC\u062F.");
      showToast("\u0635\u062F\u0627\u06CC\u06CC \u062A\u0634\u062E\u06CC\u0635 \u062F\u0627\u062F\u0647 \u0646\u0634\u062F. \u062F\u0648\u0628\u0627\u0631\u0647 \u0627\u0645\u062A\u062D\u0627\u0646 \u06A9\u0646\u06CC\u062F.");
      return;
    }
    const box = $("voice-transcript");
    box.classList.remove("hidden");
    box.innerHTML = "<b>\u0645\u062A\u0646 \u062A\u0634\u062E\u06CC\u0635\u200C\u062F\u0627\u062F\u0647\u200C\u0634\u062F\u0647:</b> " + esc2(recognized);
    $("voice-text").value = recognized;
    const parsed = parsePurchase(recognized);
    const changed = applyParsed(parsed, true);
    updateVoiceUI("idle", "\u062B\u0628\u062A \u0635\u0648\u062A\u06CC \u062A\u0645\u0627\u0645 \u0634\u062F", "\u062F\u0648\u0628\u0627\u0631\u0647 \u0628\u0632\u0646\u06CC\u062F \u062A\u0627 \u062C\u0645\u0644\u0647 \u062F\u06CC\u06AF\u0631\u06CC \u0628\u06AF\u0648\u06CC\u06CC\u062F\u060C \u06CC\u0627 \u0641\u06CC\u0644\u062F\u0647\u0627 \u0631\u0627 \u0648\u06CC\u0631\u0627\u06CC\u0634 \u06A9\u0646\u06CC\u062F.");
    if (changed) showToast("\u0641\u06CC\u0644\u062F\u0647\u0627 \u0627\u0632 \u0635\u062F\u0627 \u067E\u0631 \u0634\u062F\u061B \u0644\u0637\u0641\u0627\u064B \u0628\u0631\u0631\u0633\u06CC \u0648 \u0630\u062E\u06CC\u0631\u0647 \u06A9\u0646\u06CC\u062F.");
    else showToast("\u0627\u0632 \u0627\u06CC\u0646 \u062C\u0645\u0644\u0647 \u0641\u06CC\u0644\u062F\u06CC \u062A\u0634\u062E\u06CC\u0635 \u062F\u0627\u062F\u0647 \u0646\u0634\u062F\u061B \u0641\u06CC\u0644\u062F\u0647\u0627 \u0631\u0627 \u062F\u0633\u062A\u06CC \u067E\u0631 \u06A9\u0646\u06CC\u062F.");
  }
  function applyParsed(parsed, fromVoice) {
    let changed = false;
    if (parsed.name) {
      $("f-name").value = parsed.name;
      changed = true;
    }
    if (parsed.qty > 0) {
      $("f-qty").value = cleanNum(parsed.qty);
      changed = true;
    }
    if (parsed.unit) {
      $("f-unit").value = parsed.unit;
      changed = true;
    }
    if (parsed.store) {
      $("f-store").value = parsed.store;
      changed = true;
    }
    if (parsed.requestCode) {
      $("f-code").value = parsed.requestCode;
      changed = true;
    }
    if (parsed.taxId) {
      $("f-taxid").value = parsed.taxId;
      changed = true;
    }
    if (parsed.note) {
      $("f-note").value = parsed.note;
      changed = true;
    }
    if (parsed.date) {
      setFormDate(parsed.date);
      changed = true;
    }
    if (parsed.unitPrice > 0 || parsed.total > 0) {
      const qty = inputNum("f-qty") > 0 ? inputNum("f-qty") : 1;
      const up = parsed.unitPrice > 0 ? parsed.unitPrice : Math.round(parsed.total / qty);
      const total = parsed.total > 0 ? parsed.total : Math.round(up * qty);
      $("f-unitprice").value = cleanNum(up);
      $("f-total").value = cleanNum(total);
      state.priceMode = parsed.unitPriceExplicit ? "unit" : "total";
      changed = true;
    }
    if (changed) {
      if (fromVoice) state.formSource = "voice";
      markDirty();
    }
    return changed;
  }
  function parseTyped() {
    const text = $("voice-text").value.trim();
    if (!text) {
      showToast("\u062C\u0645\u0644\u0647\u200C\u0627\u06CC \u0628\u0646\u0648\u06CC\u0633\u06CC\u062F.");
      return;
    }
    const parsed = parsePurchase(text);
    const box = $("voice-transcript");
    box.classList.remove("hidden");
    box.innerHTML = "<b>\u062C\u0645\u0644\u0647:</b> " + esc2(text);
    const changed = applyParsed(parsed, false);
    if (changed) showToast("\u0641\u06CC\u0644\u062F\u0647\u0627 \u067E\u0631 \u0634\u062F\u061B \u0628\u0631\u0631\u0633\u06CC \u0648 \u0630\u062E\u06CC\u0631\u0647 \u06A9\u0646\u06CC\u062F.");
    else showToast("\u0641\u06CC\u0644\u062F\u06CC \u0627\u0632 \u0627\u06CC\u0646 \u062C\u0645\u0644\u0647 \u062A\u0634\u062E\u06CC\u0635 \u062F\u0627\u062F\u0647 \u0646\u0634\u062F\u061B \u0644\u0637\u0641\u0627\u064B \u06A9\u0627\u0645\u0644\u200C\u062A\u0631 \u0628\u0646\u0648\u06CC\u0633\u06CC\u062F.");
  }
  function renderDatePicker() {
    const { jy, jm } = state.datePicker;
    $("date-title").textContent = jalaliMonthName(jm) + " " + fmtNum(jy);
    const sel = isoToJalali($("f-date").value);
    const len = jalaliMonthLength(jy, jm);
    const offset = monthFirstOffset(jy, jm);
    const today = todayISO();
    let html = "";
    for (let i = 0; i < offset; i += 1) html += '<button type="button" class="date-cell empty" tabindex="-1" aria-hidden="true"></button>';
    for (let d = 1; d <= len; d += 1) {
      const iso = jalaliToIso(jy, jm, d);
      const cls = ["date-cell"];
      if (sel && sel.jy === jy && sel.jm === jm && sel.jd === d) cls.push("selected");
      if (iso === today) cls.push("today");
      html += `<button type="button" class="${cls.join(" ")}" data-action="pick-date" data-day="${d}">${fmtNum(d)}</button>`;
    }
    $("date-grid").innerHTML = html;
  }
  function openDatePicker() {
    const j = isoToJalali($("f-date").value) || isoToJalali(todayISO());
    state.datePicker = { jy: j.jy, jm: j.jm };
    renderDatePicker();
    openModal("modal-date");
  }
  function moveDatePicker(delta) {
    let { jy, jm } = state.datePicker;
    jm += delta;
    if (jm < 1) {
      jm = 12;
      jy -= 1;
    }
    if (jm > 12) {
      jm = 1;
      jy += 1;
    }
    state.datePicker = { jy, jm };
    renderDatePicker();
  }
  function pickDate(day) {
    const { jy, jm } = state.datePicker;
    setFormDate(jalaliToIso(jy, jm, day));
    closeModalEl($("modal-date"));
    markDirty();
  }
  function pickToday() {
    setFormDate(todayISO());
    closeModalEl($("modal-date"));
    markDirty();
  }
  async function saveForm(e) {
    e.preventDefault();
    if (!state.currentId && !canAddPurchase()) {
      openSubscriptionModal("locked");
      return;
    }
    const name = $("f-name").value.trim();
    if (!name) {
      showToast("\u0646\u0627\u0645 \u062E\u0631\u06CC\u062F \u0631\u0627 \u0648\u0627\u0631\u062F \u06A9\u0646\u06CC\u062F.");
      $("f-name").focus();
      return;
    }
    const taxId = cleanTaxId($("f-taxid").value);
    if ($("f-status").checked && !taxId) {
      showToast("\u06A9\u062F \u0645\u0644\u06CC / \u0634\u0645\u0627\u0631\u0647 \u0627\u0642\u062A\u0635\u0627\u062F\u06CC \u0631\u0627 \u0648\u0627\u0631\u062F \u06A9\u0646\u06CC\u062F.");
      $("f-taxid").focus();
      return;
    }
    try {
      await ensureDraftPhotos();
    } catch (err) {
      console.warn(err);
    }
    const existing = state.currentId ? state.purchases.find((p) => p.id === state.currentId) : null;
    const now = nowIso();
    let qty = inputNum("f-qty");
    if (!(qty > 0)) qty = 1;
    let unitPrice = Math.max(0, round2(inputNum("f-unitprice")));
    let total = Math.max(0, round2(inputNum("f-total")));
    if (!(total > 0) && unitPrice > 0) total = round2(unitPrice * qty);
    if (!(unitPrice > 0) && total > 0) unitPrice = round2(total / qty);
    const rec = normalizePurchase({
      id: existing ? existing.id : newId("p"),
      name,
      qty,
      unit: $("f-unit").value.trim(),
      store: $("f-store").value.trim(),
      category: $("f-category") ? $("f-category").value.trim() : "",
      unitPrice,
      totalPrice: total,
      requestCode: $("f-code").value.trim(),
      taxId,
      note: $("f-note").value.trim(),
      date: $("f-date").value || todayISO(),
      status: $("f-status").checked ? "done" : "pending",
      source: existing ? existing.source : state.formSource,
      photoCount: state.draftPhotos.length,
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now
    });
    rec.photoCount = state.draftPhotos.length;
    try {
      await db_default.put("purchases", rec);
      const oldPhotos = await db_default.all("photos");
      const keepIds = new Set(state.draftPhotos.map((ph) => ph.id));
      for (const ph of oldPhotos) {
        if (ph.purchaseId === rec.id && !keepIds.has(ph.id)) await db_default.del("photos", ph.id);
      }
      for (const ph of state.draftPhotos) {
        await db_default.put("photos", {
          id: ph.id,
          purchaseId: rec.id,
          kind: ph.kind === "receipt" ? "receipt" : "invoice",
          blob: ph.blob,
          createdAt: ph.createdAt || now
        });
      }
      const idx = state.purchases.findIndex((p) => p.id === rec.id);
      if (idx >= 0) state.purchases[idx] = rec;
      else state.purchases.push(rec);
      sortPurchases();
      refreshSuggestions();
      state.formDirty = false;
      state.currentId = null;
      resetOcrState();
      showToast(existing ? "\u062E\u0631\u06CC\u062F \u0648\u06CC\u0631\u0627\u06CC\u0634 \u0634\u062F." : "\u062E\u0631\u06CC\u062F \u0630\u062E\u06CC\u0631\u0647 \u0634\u062F.");
      switchView(state.returnView || "dashboard");
      refreshChrome();
    } catch (err) {
      console.error("save purchase failed", err);
      showToast("\u0630\u062E\u06CC\u0631\u0647\u200C\u0633\u0627\u0632\u06CC \u0645\u0645\u06A9\u0646 \u0646\u0634\u062F. \u0645\u0645\u06A9\u0646 \u0627\u0633\u062A \u0641\u0636\u0627\u06CC \u06AF\u0648\u0634\u06CC \u067E\u0631 \u0628\u0627\u0634\u062F.");
    }
  }
  function hideUndoBar() {
    const bar = $("undo-bar");
    if (bar) bar.classList.add("hidden");
    if (state.undo.timer) {
      clearTimeout(state.undo.timer);
      state.undo.timer = null;
    }
    state.undo.onUndo = null;
  }
  function showUndoBar(text, onUndo) {
    const bar = $("undo-bar");
    if (!bar) return;
    if (state.undo.timer) clearTimeout(state.undo.timer);
    state.undo.onUndo = onUndo;
    const txt = $("undo-text");
    if (txt) txt.textContent = text;
    bar.classList.remove("hidden");
    state.undo.timer = setTimeout(hideUndoBar, 8e3);
  }
  async function undoDelete() {
    const fn = state.undo.onUndo;
    hideUndoBar();
    if (fn) await fn();
  }
  function confirmDeleteCurrent() {
    const id = state.currentId;
    if (!id) return;
    openConfirm("\u062D\u0630\u0641 \u0627\u06CC\u0646 \u062E\u0631\u06CC\u062F\u061F", "\u0627\u06CC\u0646 \u062E\u0631\u06CC\u062F \u0648 \u0639\u06A9\u0633\u200C\u0647\u0627\u06CC \u0622\u0646 \u062D\u0630\u0641 \u0645\u06CC\u200C\u0634\u0648\u062F. \u062A\u0627 \u0686\u0646\u062F \u062B\u0627\u0646\u06CC\u0647 \u0627\u0645\u06A9\u0627\u0646 \u0628\u0631\u06AF\u0631\u062F\u0627\u0646\u062F\u0646 \u062F\u0627\u0631\u06CC\u062F.", "\u062D\u0630\u0641", async () => {
      try {
        const rec = state.purchases.find((p) => p.id === id);
        if (!rec) return;
        const allPhotos = await db_default.all("photos");
        const removedPhotos = allPhotos.filter((ph) => ph.purchaseId === id).map((ph) => ({ ...ph }));
        await db_default.del("purchases", id);
        for (const ph of removedPhotos) await db_default.del("photos", ph.id);
        state.purchases = state.purchases.filter((p) => p.id !== id);
        state.formDirty = false;
        state.currentId = null;
        state.draftPhotos = [];
        switchView(state.returnView || "dashboard");
        refreshChrome();
        showUndoBar("\u062E\u0631\u06CC\u062F \u062D\u0630\u0641 \u0634\u062F.", async () => {
          try {
            await db_default.put("purchases", rec);
            for (const ph of removedPhotos) await db_default.put("photos", ph);
            if (!state.purchases.some((p) => p.id === rec.id)) state.purchases.push(rec);
            sortPurchases();
            refreshSuggestions();
            renderCurrentView();
            refreshChrome();
            showToast("\u062E\u0631\u06CC\u062F \u0628\u0631\u06AF\u0631\u062F\u0627\u0646\u062F\u0647 \u0634\u062F.");
          } catch (err2) {
            console.error(err2);
            showToast("\u0628\u0631\u06AF\u0631\u062F\u0627\u0646\u062F\u0646 \u062E\u0631\u06CC\u062F \u0645\u0645\u06A9\u0646 \u0646\u0634\u062F.");
          }
        });
      } catch (err) {
        console.error(err);
        showToast("\u062D\u0630\u0641 \u062E\u0631\u06CC\u062F \u0645\u0645\u06A9\u0646 \u0646\u0634\u062F.");
      }
    });
  }
  function showImportModal() {
    if (!canAddPurchase()) {
      openSubscriptionModal("locked");
      return;
    }
    state.pendingImport = null;
    $("excel-input").value = "";
    $("excel-input").disabled = false;
    $("import-preview").classList.add("hidden");
    $("import-preview").innerHTML = "";
    $("import-dupe-row").classList.add("hidden");
    $("import-skip-dupes").checked = true;
    const btn = $("import-main-btn");
    btn.disabled = false;
    btn.textContent = "\u0628\u0631\u0631\u0633\u06CC \u0641\u0627\u06CC\u0644";
    openModal("modal-import");
  }
  function onExcelInputChange() {
    state.pendingImport = null;
    $("import-preview").classList.add("hidden");
    $("import-preview").innerHTML = "";
    $("import-dupe-row").classList.add("hidden");
    const btn = $("import-main-btn");
    btn.disabled = false;
    btn.textContent = "\u0628\u0631\u0631\u0633\u06CC \u0641\u0627\u06CC\u0644";
  }
  function updateImportButton() {
    const btn = $("import-main-btn");
    const p = state.pendingImport;
    if (!p) {
      btn.disabled = false;
      btn.textContent = "\u0628\u0631\u0631\u0633\u06CC \u0641\u0627\u06CC\u0644";
      return;
    }
    const skip = $("import-skip-dupes").checked;
    const count = p.valid.length + (skip ? 0 : p.duplicates.length);
    btn.disabled = count === 0;
    btn.textContent = count > 0 ? `\u062B\u0628\u062A ${fmtNum(count)} \u0631\u062F\u06CC\u0641` : "\u0631\u062F\u06CC\u0641\u06CC \u0628\u0631\u0627\u06CC \u062B\u0628\u062A \u0646\u06CC\u0633\u062A";
  }
  function importRowHtml(rec, isDup) {
    const price = rec.totalPrice > 0 ? money(rec.totalPrice) : "\u0628\u062F\u0648\u0646 \u0642\u06CC\u0645\u062A (\u062F\u0631 \u0627\u0646\u062A\u0638\u0627\u0631 \u062A\u06A9\u0645\u06CC\u0644)";
    const qty = fmtNum(rec.qty) + " " + (rec.unit || "");
    return `<div class="import-row">
    <span class="main">${isDup ? "\u21BA " : ""}${esc2(rec.name)} <small style="color:var(--muted)">${esc2(qty.trim())}${rec.requestCode ? " \u2022 \u06A9\u062F " + esc2(rec.requestCode) : ""}</small></span>
    <span class="side">${isDup ? "\u062A\u06A9\u0631\u0627\u0631\u06CC \u2022 " : ""}${price}</span>
  </div>`;
  }
  function renderImportPreview(p) {
    const box = $("import-preview");
    box.classList.remove("hidden");
    const parts = [];
    parts.push(`<div class="import-stats">
    <span class="import-stat ok">\u0633\u0627\u0644\u0645: ${fmtNum(p.valid.length)}</span>
    <span class="import-stat warn">\u062A\u06A9\u0631\u0627\u0631\u06CC: ${fmtNum(p.duplicates.length)}</span>
    <span class="import-stat bad">\u0646\u0627\u0645\u0639\u062A\u0628\u0631: ${fmtNum(p.invalidCount)}</span>
    <span class="import-stat" style="background:#e2e8f0;color:#334155;">\u06A9\u0644 \u0631\u062F\u06CC\u0641\u200C\u0647\u0627: ${fmtNum(p.totalRows)}</span>
  </div>`);
    if (!p.totalRows) {
      parts.push('<div class="empty-inline">\u0631\u062F\u06CC\u0641 \u062F\u0627\u062F\u0647\u200C\u0627\u06CC \u062F\u0631 \u0641\u0627\u06CC\u0644 \u067E\u06CC\u062F\u0627 \u0646\u0634\u062F. \u0633\u0631\u0633\u062A\u0648\u0646\u200C\u0647\u0627 \u0631\u0627 \u0628\u0631\u0631\u0633\u06CC \u06A9\u0646\u06CC\u062F \u0648 \u062F\u0627\u062F\u0647\u200C\u0647\u0627 \u0631\u0627 \u0632\u06CC\u0631 \u0622\u0646\u200C\u0647\u0627 \u0648\u0627\u0631\u062F \u06A9\u0646\u06CC\u062F.</div>');
    } else {
      for (const rec of p.valid.slice(0, 6)) parts.push(importRowHtml(rec, false));
      for (const rec of p.duplicates.slice(0, 3)) parts.push(importRowHtml(rec, true));
      if (p.valid.length + p.duplicates.length > 9) parts.push('<div class="empty-inline">\u0641\u0642\u0637 \u062A\u0639\u062F\u0627\u062F\u06CC \u0627\u0632 \u0631\u062F\u06CC\u0641\u200C\u0647\u0627 \u0628\u0631\u0627\u06CC \u067E\u06CC\u0634\u200C\u0646\u0645\u0627\u06CC\u0634 \u0646\u0634\u0627\u0646 \u062F\u0627\u062F\u0647 \u0634\u062F\u0647 \u0627\u0633\u062A.</div>');
      if (!p.valid.length && !p.duplicates.length) parts.push('<div class="empty-inline">\u0631\u062F\u06CC\u0641 \u0642\u0627\u0628\u0644 \u062B\u0628\u062A\u06CC \u0648\u062C\u0648\u062F \u0646\u062F\u0627\u0631\u062F.</div>');
    }
    box.innerHTML = parts.join("");
    const dupeRow = $("import-dupe-row");
    dupeRow.classList.toggle("hidden", p.duplicates.length === 0);
    updateImportButton();
  }
  async function doImportClick() {
    if (state.pendingImport) {
      await commitImport();
      return;
    }
    const file = $("excel-input").files && $("excel-input").files[0];
    if (!file) {
      showToast("\u0627\u0648\u0644 \u0641\u0627\u06CC\u0644 \u0627\u06A9\u0633\u0644 \u0631\u0627 \u0627\u0646\u062A\u062E\u0627\u0628 \u06A9\u0646\u06CC\u062F.");
      return;
    }
    const btn = $("import-main-btn");
    btn.disabled = true;
    btn.textContent = "\u062F\u0631 \u062D\u0627\u0644 \u062E\u0648\u0627\u0646\u062F\u0646...";
    try {
      const buf = await file.arrayBuffer();
      const rows = readWorkbookRows(buf, file.name);
      const preview = parseImportRows(rows, state.purchases, todayISO());
      preview.fileName = file.name;
      state.pendingImport = preview;
      renderImportPreview(preview);
    } catch (err) {
      console.error("excel read failed", err);
      state.pendingImport = null;
      $("import-preview").classList.add("hidden");
      $("import-dupe-row").classList.add("hidden");
      btn.disabled = false;
      btn.textContent = "\u0628\u0631\u0631\u0633\u06CC \u0641\u0627\u06CC\u0644";
      showToast("\u062E\u0648\u0627\u0646\u062F\u0646 \u0641\u0627\u06CC\u0644 \u0645\u0645\u06A9\u0646 \u0646\u0634\u062F: " + (err && err.message ? err.message : "\u062E\u0637\u0627\u06CC \u0646\u0627\u0645\u0634\u062E\u0635"));
    }
  }
  async function commitImport() {
    const p = state.pendingImport;
    if (!p) return;
    const skip = $("import-skip-dupes").checked;
    const recs = [...p.valid, ...skip ? [] : p.duplicates];
    if (!recs.length) {
      showToast("\u0631\u062F\u06CC\u0641\u06CC \u0628\u0631\u0627\u06CC \u062B\u0628\u062A \u0646\u06CC\u0633\u062A.");
      return;
    }
    const btn = $("import-main-btn");
    btn.disabled = true;
    try {
      const now = nowIso();
      const saved = [];
      for (const r of recs) {
        const rec = normalizePurchase({ ...r, id: newId("p"), createdAt: now, updatedAt: now });
        await db_default.put("purchases", rec);
        saved.push(rec);
      }
      state.purchases.push(...saved);
      sortPurchases();
      refreshChrome();
      const pendingCount = saved.filter((r) => r.status === "pending").length;
      state.pendingImport = null;
      closeModalEl($("modal-import"));
      $("search-input").value = "";
      $("filter-status").value = "all";
      showToast(`${fmtNum(saved.length)} \u0631\u062F\u06CC\u0641 \u062B\u0628\u062A \u0634\u062F` + (pendingCount ? ` (${fmtNum(pendingCount)} \u062F\u0631 \u0627\u0646\u062A\u0638\u0627\u0631 \u062A\u06A9\u0645\u06CC\u0644)` : "") + (skip && p.duplicates.length ? `\u061B ${fmtNum(p.duplicates.length)} \u062A\u06A9\u0631\u0627\u0631\u06CC \u0631\u062F \u0634\u062F` : "") + ".");
      switchView("list");
    } catch (err) {
      console.error("excel import failed", err);
      btn.disabled = false;
      showToast("\u062B\u0628\u062A \u0631\u062F\u06CC\u0641\u200C\u0647\u0627 \u0645\u0645\u06A9\u0646 \u0646\u0634\u062F: " + (err && err.message ? err.message : "\u062E\u0637\u0627\u06CC \u0646\u0627\u0645\u0634\u062E\u0635"));
    }
  }
  async function handleSaveBlob(blob, fileName, mime, okMessage) {
    try {
      await saveBlobFile(blob, fileName, mime);
      showToast(okMessage);
      return true;
    } catch (err) {
      if (isCancelError(err)) return false;
      console.error("save file failed", err);
      showToast("\u0633\u0627\u062E\u062A \u06CC\u0627 \u0630\u062E\u06CC\u0631\u0647 \u0641\u0627\u06CC\u0644 \u0645\u0645\u06A9\u0646 \u0646\u0634\u062F: " + (err && err.message ? err.message : "\u062E\u0637\u0627\u06CC \u0646\u0627\u0645\u0634\u062E\u0635"));
      return false;
    }
  }
  async function exportExcelFlow() {
    if (!state.purchases.length) {
      showToast("\u0647\u0646\u0648\u0632 \u062E\u0631\u06CC\u062F\u06CC \u0628\u0631\u0627\u06CC \u062E\u0631\u0648\u062C\u06CC \u06AF\u0631\u0641\u062A\u0646 \u0646\u06CC\u0633\u062A.");
      return;
    }
    try {
      const buf = exportExcel(state.purchases);
      const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const name = `tankhah-${dateStamp()}.xlsx`;
      await handleSaveBlob(blob, name, blob.type, isNativePlatform() ? "\u0641\u0627\u06CC\u0644 \u0627\u06A9\u0633\u0644 \u0622\u0645\u0627\u062F\u0647 \u0634\u062F\u061B \u0622\u0646 \u0631\u0627 \u0630\u062E\u06CC\u0631\u0647 \u06CC\u0627 \u0627\u0631\u0633\u0627\u0644 \u06A9\u0646\u06CC\u062F." : "\u0641\u0627\u06CC\u0644 \u0627\u06A9\u0633\u0644 \u062F\u0627\u0646\u0644\u0648\u062F \u0634\u062F.");
    } catch (err) {
      console.error("export excel failed", err);
      showToast("\u062E\u0631\u0648\u062C\u06CC \u0627\u06A9\u0633\u0644 \u0633\u0627\u062E\u062A\u0647 \u0646\u0634\u062F: " + (err && err.message ? err.message : "\u062E\u0637\u0627\u06CC \u0646\u0627\u0645\u0634\u062E\u0635"));
    }
  }
  async function exportFilteredFlow() {
    const list = filteredPurchases();
    if (!list.length) {
      showToast("\u062E\u0631\u06CC\u062F\u06CC \u0628\u0627 \u0641\u06CC\u0644\u062A\u0631 \u0641\u0639\u0644\u06CC \u0646\u06CC\u0633\u062A.");
      return;
    }
    try {
      const buf = exportExcel(list);
      const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const name = `tankhah-list-${dateStamp()}.xlsx`;
      const saved = await handleSaveBlob(blob, name, blob.type, isNativePlatform() ? "\u0641\u0627\u06CC\u0644 \u0627\u06A9\u0633\u0644 \u0641\u0647\u0631\u0633\u062A \u0641\u0639\u0644\u06CC \u0622\u0645\u0627\u062F\u0647 \u0634\u062F\u061B \u0622\u0646 \u0631\u0627 \u0630\u062E\u06CC\u0631\u0647 \u06CC\u0627 \u0627\u0631\u0633\u0627\u0644 \u06A9\u0646\u06CC\u062F." : "\u0641\u0627\u06CC\u0644 \u0627\u06A9\u0633\u0644 \u0641\u0647\u0631\u0633\u062A \u0641\u0639\u0644\u06CC \u062F\u0627\u0646\u0644\u0648\u062F \u0634\u062F.");
      if (saved) showToast(`\u062E\u0631\u0648\u062C\u06CC \u0627\u06A9\u0633\u0644 \u0627\u0632 ${fmtNum(list.length)} \u062E\u0631\u06CC\u062F \u0633\u0627\u062E\u062A\u0647 \u0634\u062F.`);
    } catch (err) {
      console.error("export filtered excel failed", err);
      showToast("\u062E\u0631\u0648\u062C\u06CC \u0627\u06A9\u0633\u0644 \u0633\u0627\u062E\u062A\u0647 \u0646\u0634\u062F: " + (err && err.message ? err.message : "\u062E\u0637\u0627\u06CC \u0646\u0627\u0645\u0634\u062E\u0635"));
    }
  }
  async function exportPdfFlow() {
    const bounds = reportBounds(state.reportRange);
    const inRange = state.purchases.filter((p) => {
      if (bounds.start && p.date < bounds.start) return false;
      if (bounds.end && p.date > bounds.end) return false;
      return true;
    });
    if (!inRange.length) {
      showToast("\u062E\u0631\u06CC\u062F\u06CC \u062F\u0631 \u0627\u06CC\u0646 \u0628\u0627\u0632\u0647 \u0628\u0631\u0627\u06CC \u06AF\u0632\u0627\u0631\u0634 \u0646\u06CC\u0633\u062A.");
      return;
    }
    const priced = inRange.filter((p) => p.totalPrice > 0);
    const total = priced.reduce((s2, p) => s2 + p.totalPrice, 0);
    const avg = priced.length ? total / priced.length : 0;
    const noPrice = inRange.filter((p) => !(p.totalPrice > 0)).length;
    const info = limitInfo();
    let periodLabel = "";
    if (info.budget > 0) {
      periodLabel = "\u062F\u0648\u0631\u0647 \u062A\u0646\u062E\u0648\u0627\u0647: " + (state.settings.periodStart === "monthly" ? "\u0645\u0627\u0647 \u0645\u06CC\u0644\u0627\u062F\u06CC" : state.settings.periodStart === "all" ? "\u06A9\u0644 \u062E\u0631\u06CC\u062F\u0647\u0627" : "\u0645\u0627\u0647 \u0634\u0645\u0633\u06CC");
    }
    const sorted = [...inRange].sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")) || String(a.createdAt || "").localeCompare(String(b.createdAt || "")));
    const html = buildReportHtml({
      rangeLabel: bounds.label,
      periodLabel,
      generatedAt: formatJalali(todayISO(), "long"),
      total,
      count: inRange.length,
      avg,
      noPrice,
      budget: info.budget,
      spent: info.spent,
      remaining: info.remaining,
      categories: categoryEntries(priced),
      stores: groupSum(priced, (p) => normalizeFa(p.store || "").trim() || "__none", (p) => p.store || "\u0646\u0627\u0645\u0634\u062E\u0635").sort((a, b) => b.total - a.total).slice(0, 8),
      purchases: sorted.map((p) => ({ ...p, dateLabel: formatJalali(p.date, "long") }))
    });
    try {
      showToast("\u062F\u0631 \u062D\u0627\u0644 \u0633\u0627\u062E\u062A PDF...");
      const res = await printReportPdf(html, `tankhah-report-${dateStamp()}.pdf`);
      if (res && res.native) showToast("\u0641\u0627\u06CC\u0644 PDF \u0622\u0645\u0627\u062F\u0647 \u0634\u062F\u061B \u0622\u0646 \u0631\u0627 \u0630\u062E\u06CC\u0631\u0647 \u06CC\u0627 \u0627\u0631\u0633\u0627\u0644 \u06A9\u0646\u06CC\u062F.");
      else showToast("\u067E\u0646\u062C\u0631\u0647 \u0686\u0627\u067E \u0628\u0627\u0632 \u0634\u062F\u061B \xAB\u0630\u062E\u06CC\u0631\u0647 \u0628\u0647 \u0639\u0646\u0648\u0627\u0646 PDF\xBB \u0631\u0627 \u0627\u0646\u062A\u062E\u0627\u0628 \u06A9\u0646\u06CC\u062F.");
    } catch (err) {
      console.error("pdf export failed", err);
      showToast("\u0633\u0627\u062E\u062A PDF \u0645\u0645\u06A9\u0646 \u0646\u0634\u062F: " + (err && err.message ? err.message : "\u062E\u0637\u0627\u06CC \u0646\u0627\u0645\u0634\u062E\u0635"));
    }
  }
  async function templateFlow() {
    try {
      const buf = buildImportTemplate();
      const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      await handleSaveBlob(blob, "tankhah-import-template.xlsx", blob.type, isNativePlatform() ? "\u0641\u0627\u06CC\u0644 \u0646\u0645\u0648\u0646\u0647 \u0622\u0645\u0627\u062F\u0647 \u0634\u062F\u061B \u0622\u0646 \u0631\u0627 \u0630\u062E\u06CC\u0631\u0647 \u06CC\u0627 \u0627\u0631\u0633\u0627\u0644 \u06A9\u0646\u06CC\u062F." : "\u0641\u0627\u06CC\u0644 \u0646\u0645\u0648\u0646\u0647 \u062F\u0627\u0646\u0644\u0648\u062F \u0634\u062F.");
    } catch (err) {
      console.error("template failed", err);
      showToast("\u0633\u0627\u062E\u062A \u0641\u0627\u06CC\u0644 \u0646\u0645\u0648\u0646\u0647 \u0645\u0645\u06A9\u0646 \u0646\u0634\u062F: " + (err && err.message ? err.message : "\u062E\u0637\u0627\u06CC \u0646\u0627\u0645\u0634\u062E\u0635"));
    }
  }
  async function exportJsonFlow() {
    try {
      const photos = await db_default.all("photos");
      const backupPhotos = [];
      for (const ph of photos) {
        if (!ph.blob) continue;
        backupPhotos.push({
          id: ph.id,
          purchaseId: ph.purchaseId,
          kind: ph.kind === "receipt" ? "receipt" : "invoice",
          createdAt: ph.createdAt || "",
          mime: ph.blob.type || "image/jpeg",
          data: await blobToDataURL(ph.blob)
        });
      }
      const backup = {
        app: "tankhah",
        version: 1,
        exportedAt: nowIso(),
        settings: { ...state.settings },
        purchases: state.purchases.map((p) => ({ ...p, photoCount: backupPhotos.filter((ph) => ph.purchaseId === p.id).length })),
        photos: backupPhotos
      };
      const blob = new Blob([JSON.stringify(backup)], { type: "application/json" });
      const saved = await handleSaveBlob(blob, `tankhah-backup-${dateStamp()}.json`, "application/json", isNativePlatform() ? "\u067E\u0634\u062A\u06CC\u0628\u0627\u0646 \u06A9\u0627\u0645\u0644 \u0622\u0645\u0627\u062F\u0647 \u0634\u062F\u061B \u0622\u0646 \u0631\u0627 \u0630\u062E\u06CC\u0631\u0647 \u06CC\u0627 \u0627\u0631\u0633\u0627\u0644 \u06A9\u0646\u06CC\u062F." : "\u0641\u0627\u06CC\u0644 \u067E\u0634\u062A\u06CC\u0628\u0627\u0646 \u06A9\u0627\u0645\u0644 \u062F\u0627\u0646\u0644\u0648\u062F \u0634\u062F.");
      if (saved) {
        const at = nowIso();
        state.settings = { ...state.settings, lastBackupAt: at };
        try {
          await db_default.setSetting("lastBackupAt", at);
        } catch (e) {
          console.warn("save backup date failed", e);
        }
        renderBackupAlert();
        const bs = $("backup-status");
        if (bs) bs.textContent = backupStatusText();
      }
    } catch (err) {
      console.error("backup failed", err);
      showToast("\u0633\u0627\u062E\u062A \u067E\u0634\u062A\u06CC\u0628\u0627\u0646 \u0645\u0645\u06A9\u0646 \u0646\u0634\u062F: " + (err && err.message ? err.message : "\u062E\u0637\u0627\u06CC \u0646\u0627\u0645\u0634\u062E\u0635"));
    }
  }
  async function onJsonInputChange(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (!data || data.app !== "tankhah" || !Array.isArray(data.purchases)) {
        throw new Error("\u0627\u06CC\u0646 \u0641\u0627\u06CC\u0644\u060C \u067E\u0634\u062A\u06CC\u0628\u0627\u0646 \u0645\u0639\u062A\u0628\u0631 \u062A\u0646\u062E\u0648\u0627\u0647 \u0645\u0646 \u0646\u06CC\u0633\u062A.");
      }
      const photoCount = Array.isArray(data.photos) ? data.photos.length : 0;
      openConfirm(
        "\u0628\u0627\u0632\u06CC\u0627\u0628\u06CC \u067E\u0634\u062A\u06CC\u0628\u0627\u0646",
        `${fmtNum(data.purchases.length)} \u062E\u0631\u06CC\u062F \u0648 ${fmtNum(photoCount)} \u0639\u06A9\u0633\u060C \u062C\u0627\u06CC\u06AF\u0632\u06CC\u0646 \u0647\u0645\u0647 \u062F\u0627\u062F\u0647\u200C\u0647\u0627\u06CC \u0641\u0639\u0644\u06CC \u0645\u06CC\u200C\u0634\u0648\u062F. \u0627\u062F\u0627\u0645\u0647 \u0645\u06CC\u200C\u062F\u0647\u06CC\u062F\u061F`,
        "\u0628\u0627\u0632\u06CC\u0627\u0628\u06CC",
        async () => {
          await applyBackupRestore(data);
        }
      );
    } catch (err) {
      console.error("restore read failed", err);
      showToast("\u062E\u0648\u0627\u0646\u062F\u0646 \u0641\u0627\u06CC\u0644 \u067E\u0634\u062A\u06CC\u0628\u0627\u0646 \u0645\u0645\u06A9\u0646 \u0646\u0634\u062F: " + (err && err.message ? err.message : "\u062E\u0637\u0627\u06CC \u0646\u0627\u0645\u0634\u062E\u0635"));
    }
  }
  async function applyBackupRestore(data) {
    try {
      const now = nowIso();
      const restoredPurchases = data.purchases.map((p) => normalizePurchase({ ...p, id: p && p.id ? p.id : newId("p") }));
      const idSet = new Set(restoredPurchases.map((p) => p.id));
      const restoredPhotos = [];
      for (const ph of Array.isArray(data.photos) ? data.photos : []) {
        if (!ph || !idSet.has(ph.purchaseId) || !ph.data) continue;
        let blob;
        try {
          blob = dataURLToBlob(ph.data);
        } catch (e) {
          continue;
        }
        restoredPhotos.push({
          id: ph.id || newId("ph"),
          purchaseId: ph.purchaseId,
          kind: ph.kind === "receipt" ? "receipt" : "invoice",
          blob,
          createdAt: ph.createdAt || now
        });
      }
      const counts = /* @__PURE__ */ new Map();
      for (const ph of restoredPhotos) counts.set(ph.purchaseId, (counts.get(ph.purchaseId) || 0) + 1);
      for (const p of restoredPurchases) p.photoCount = counts.get(p.id) || 0;
      const keepTrialStartAt = state.trialStartAt;
      const keepSub = { ...state.sub };
      const keepLifetime = { ...state.lifetime };
      await db_default.clear("purchases");
      await db_default.clear("photos");
      await db_default.clear("settings");
      if (keepTrialStartAt) await db_default.setSetting("trialStartAt", keepTrialStartAt);
      await db_default.setSetting("subActive", !!keepSub.active);
      await db_default.setSetting("subProductId", keepSub.productId || "");
      await db_default.setSetting("subOrderId", keepSub.orderId || "");
      await db_default.setSetting("subCheckedAt", keepSub.checkedAt || "");
      await db_default.setSetting("lifetimeActive", !!keepLifetime.active);
      await db_default.setSetting("lifetimeProductId", keepLifetime.productId || "");
      await db_default.setSetting("lifetimeOrderId", keepLifetime.orderId || "");
      await db_default.setSetting("lifetimeCheckedAt", keepLifetime.checkedAt || "");
      for (const p of restoredPurchases) await db_default.put("purchases", p);
      for (const ph of restoredPhotos) await db_default.put("photos", ph);
      const budget = Math.max(0, Math.round(Number(data.settings && data.settings.budget) || 0));
      const rawPeriod = data.settings && data.settings.periodStart;
      const periodStart = ["month", "monthly", "all"].includes(rawPeriod) ? rawPeriod : "month";
      const rawBackup = data.settings && data.settings.lastBackupAt;
      const lastBackupAt = rawBackup && Number.isFinite(new Date(rawBackup).getTime()) ? String(rawBackup) : "";
      const rawWarn = Number(data.settings && data.settings.warnThreshold);
      const warnThreshold = Number.isFinite(rawWarn) && rawWarn >= 0 && rawWarn <= 100 ? Math.round(rawWarn) : 80;
      const rawTheme = data.settings && data.settings.theme;
      const theme = ["system", "light", "dark"].includes(rawTheme) ? rawTheme : "system";
      const categories = normalizeCategories(data.settings && data.settings.categories);
      await db_default.setSetting("budget", budget);
      await db_default.setSetting("periodStart", periodStart);
      await db_default.setSetting("lastBackupAt", lastBackupAt);
      await db_default.setSetting("warnThreshold", warnThreshold);
      await db_default.setSetting("theme", theme);
      await db_default.setSetting("categories", categories);
      state.settings = { budget, periodStart, lastBackupAt, warnThreshold, theme, categories };
      applyTheme(theme);
      state.purchases = restoredPurchases;
      sortPurchases();
      refreshSuggestions();
      showToast("\u067E\u0634\u062A\u06CC\u0628\u0627\u0646 \u0628\u0627 \u0645\u0648\u0641\u0642\u06CC\u062A \u0628\u0627\u0632\u06CC\u0627\u0628\u06CC \u0634\u062F.");
      switchView("dashboard");
    } catch (err) {
      console.error("restore failed", err);
      showToast("\u0628\u0627\u0632\u06CC\u0627\u0628\u06CC \u067E\u0634\u062A\u06CC\u0628\u0627\u0646 \u0645\u0645\u06A9\u0646 \u0646\u0634\u062F: " + (err && err.message ? err.message : "\u062E\u0637\u0627\u06CC \u0646\u0627\u0645\u0634\u062E\u0635"));
    }
  }
  function confirmClearAll() {
    if (!state.purchases.length && !state.settings.budget) {
      showToast("\u062F\u0627\u062F\u0647\u200C\u0627\u06CC \u0628\u0631\u0627\u06CC \u062D\u0630\u0641 \u0646\u06CC\u0633\u062A.");
      return;
    }
    openConfirm("\u062D\u0630\u0641 \u0647\u0645\u0647 \u062F\u0627\u062F\u0647\u200C\u0647\u0627", "\u0647\u0645\u0647 \u062E\u0631\u06CC\u062F\u0647\u0627\u060C \u0639\u06A9\u0633\u200C\u0647\u0627 \u0648 \u062A\u0646\u0638\u06CC\u0645\u0627\u062A \u062A\u0646\u062E\u0648\u0627\u0647 \u062D\u0630\u0641 \u0645\u06CC\u200C\u0634\u0648\u0646\u062F. \u0627\u06CC\u0646 \u06A9\u0627\u0631 \u0628\u0631\u06AF\u0634\u062A\u200C\u067E\u0630\u06CC\u0631 \u0646\u06CC\u0633\u062A.", "\u062D\u0630\u0641 \u0647\u0645\u0647", async () => {
      try {
        const keepTrialStartAt = state.trialStartAt;
        const keepSub = { ...state.sub };
        const keepLifetime = { ...state.lifetime };
        await db_default.clear("purchases");
        await db_default.clear("photos");
        await db_default.clear("settings");
        if (keepTrialStartAt) await db_default.setSetting("trialStartAt", keepTrialStartAt);
        await db_default.setSetting("subActive", !!keepSub.active);
        await db_default.setSetting("subProductId", keepSub.productId || "");
        await db_default.setSetting("subOrderId", keepSub.orderId || "");
        await db_default.setSetting("subCheckedAt", keepSub.checkedAt || "");
        await db_default.setSetting("lifetimeActive", !!keepLifetime.active);
        await db_default.setSetting("lifetimeProductId", keepLifetime.productId || "");
        await db_default.setSetting("lifetimeOrderId", keepLifetime.orderId || "");
        await db_default.setSetting("lifetimeCheckedAt", keepLifetime.checkedAt || "");
        state.purchases = [];
        state.settings = {
          budget: 0,
          periodStart: "month",
          lastBackupAt: "",
          warnThreshold: 80,
          theme: "system",
          categories: normalizeCategories()
        };
        applyTheme("system");
        fillSettingsForm();
        renderHeader();
        showToast("\u0647\u0645\u0647 \u062F\u0627\u062F\u0647\u200C\u0647\u0627 \u062D\u0630\u0641 \u0634\u062F.");
        switchView("dashboard");
      } catch (err) {
        console.error(err);
        showToast("\u062D\u0630\u0641 \u062F\u0627\u062F\u0647\u200C\u0647\u0627 \u0645\u0645\u06A9\u0646 \u0646\u0634\u062F.");
      }
    });
  }
  function showAbout() {
    $("about-title").textContent = "\u0631\u0627\u0647\u0646\u0645\u0627\u06CC \u062B\u0628\u062A \u0635\u0648\u062A\u06CC \u0648 \u0628\u0631\u0646\u0627\u0645\u0647";
    $("about-body").innerHTML = `
    <p><b>\u062B\u0628\u062A \u0635\u0648\u062A\u06CC \u0622\u0641\u0644\u0627\u06CC\u0646 (\u0627\u0646\u062F\u0631\u0648\u06CC\u062F):</b> \u062F\u06A9\u0645\u0647 \u0645\u06CC\u06A9\u0631\u0648\u0641\u0648\u0646 \u0631\u0627 \u0628\u0632\u0646\u06CC\u062F\u060C \u062C\u0645\u0644\u0647 \u0631\u0627 \u0628\u06AF\u0648\u06CC\u06CC\u062F \u0648 \u062F\u0648\u0628\u0627\u0631\u0647 \u0628\u0632\u0646\u06CC\u062F \u062A\u0627 \u062A\u0645\u0627\u0645 \u0634\u0648\u062F. \u0645\u062A\u0646 \u0631\u0648\u06CC \u06AF\u0648\u0634\u06CC \u0648 \u0628\u062F\u0648\u0646 \u0627\u06CC\u0646\u062A\u0631\u0646\u062A \u0628\u0647 \u0641\u06CC\u0644\u062F\u0647\u0627 \u062A\u0628\u062F\u06CC\u0644 \u0645\u06CC\u200C\u0634\u0648\u062F. \u0628\u0627\u0631 \u0627\u0648\u0644 \u0645\u0645\u06A9\u0646 \u0627\u0633\u062A \u0686\u0646\u062F \u062B\u0627\u0646\u06CC\u0647 \u0622\u0645\u0627\u062F\u0647\u200C\u0633\u0627\u0632\u06CC \u0637\u0648\u0644 \u0628\u06A9\u0634\u062F.</p>
    <div class="ex">\u062F\u0648 \u06A9\u06CC\u0644\u0648 \u0633\u06CC\u0628 \u0627\u0632 \u0641\u0631\u0648\u0634\u06AF\u0627\u0647 \u0631\u0641\u0627\u0647 \u0628\u0647 \u0642\u06CC\u0645\u062A \u067E\u0646\u062C\u0627\u0647 \u0647\u0632\u0627\u0631 \u062A\u0648\u0645\u0627\u0646 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u062E\u0631\u06CC\u062F \u06F1\u06F2\u06F3\u06F4</div>
    <div class="ex">\u0633\u0647 \u0628\u0633\u062A\u0647 \u0634\u06CC\u0631 \u0627\u0632 \u0647\u0627\u06CC\u067E\u0631 \u062A\u0633\u062A \u0628\u0647 \u0642\u06CC\u0645\u062A \u0647\u0631 \u0628\u0633\u062A\u0647 \u06F2\u06F5 \u0647\u0632\u0627\u0631 \u062A\u0648\u0645\u0627\u0646 \u06A9\u062F \u06F1\u06F2\u06F3\u06F4</div>
    <div class="ex">\u067E\u0646\u062C \u0639\u062F\u062F \u062F\u0641\u062A\u0631 \u0627\u0632 \u0641\u0631\u0648\u0634\u06AF\u0627\u0647 \u0644\u0648\u0627\u0632\u0645 \u062A\u062D\u0631\u06CC\u0631 \u06F2\u06F0\u06F0 \u0647\u0632\u0627\u0631 \u062A\u0648\u0645\u0627\u0646 \u0627\u0645\u0631\u0648\u0632 \u06A9\u062F \u0645\u0644\u06CC \u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7\u06F8\u06F9\u06F0 \u062A\u0648\u0636\u06CC\u062D\u0627\u062A \u0628\u0631\u0627\u06CC \u062F\u0641\u062A\u0631 \u0645\u0631\u06A9\u0632\u06CC</div>
    <p><b>\u0646\u06A9\u062A\u0647:</b> \xAB\u0628\u0647 \u0642\u06CC\u0645\u062A ...\xBB \u0642\u06CC\u0645\u062A \u06A9\u0644 \u0627\u0633\u062A \u0648 \xAB\u0647\u0631 \u06A9\u06CC\u0644\u0648 ...\xBB \u06CC\u0627 \xAB\u0642\u06CC\u0645\u062A \u0648\u0627\u062D\u062F ...\xBB \u0642\u06CC\u0645\u062A \u0648\u0627\u062D\u062F \u0631\u0627 \u0645\u0634\u062E\u0635 \u0645\u06CC\u200C\u06A9\u0646\u062F.</p>
    <p>\u062F\u0631 \u0645\u0631\u0648\u0631\u06AF\u0631 \u06A9\u0627\u0645\u067E\u06CC\u0648\u062A\u0631\u060C \u062B\u0628\u062A \u0635\u0648\u062A\u06CC \u0641\u0639\u0627\u0644 \u0646\u06CC\u0633\u062A\u061B \u0627\u0632 \u06A9\u0627\u062F\u0631 \xAB\u062C\u0645\u0644\u0647 \u0631\u0627 \u062A\u0627\u06CC\u067E \u06A9\u0646\u06CC\u062F\xBB \u0627\u0633\u062A\u0641\u0627\u062F\u0647 \u06A9\u0646\u06CC\u062F \u062A\u0627 \u0647\u0645\u0627\u0646 \u062A\u0628\u062F\u06CC\u0644 \u0631\u0627 \u0628\u0628\u06CC\u0646\u06CC\u062F.</p>
    <p><b>\u062E\u0648\u0627\u0646\u062F\u0646 \u062E\u0648\u062F\u06A9\u0627\u0631 \u0639\u06A9\u0633 \u0641\u0627\u06A9\u062A\u0648\u0631 \u0648 \u0641\u06CC\u0634 (\u0627\u0646\u062F\u0631\u0648\u06CC\u062F):</b> \u0628\u0639\u062F \u0627\u0632 \u06AF\u0631\u0641\u062A\u0646 \u0639\u06A9\u0633 \u06CC\u0627 \u0627\u0646\u062A\u062E\u0627\u0628 \u0627\u0632 \u06AF\u0627\u0644\u0631\u06CC\u060C \u0645\u062A\u0646 \u0639\u06A9\u0633 \u0631\u0648\u06CC \u06AF\u0648\u0634\u06CC \u0648 \u0628\u062F\u0648\u0646 \u0627\u06CC\u0646\u062A\u0631\u0646\u062A \u062E\u0648\u0627\u0646\u062F\u0647 \u0645\u06CC\u200C\u0634\u0648\u062F \u0648 \u0645\u0628\u0644\u063A\u060C \u0641\u0631\u0648\u0634\u06AF\u0627\u0647 \u0648 \u062A\u0627\u0631\u06CC\u062E \u0628\u0647\u200C\u0635\u0648\u0631\u062A \u067E\u06CC\u0634\u0646\u0647\u0627\u062F \u0646\u0634\u0627\u0646 \u062F\u0627\u062F\u0647 \u0645\u06CC\u200C\u0634\u0648\u0646\u062F. \u0627\u06CC\u0646 \u067E\u06CC\u0634\u0646\u0647\u0627\u062F\u0647\u0627 \u062E\u0648\u062F\u06A9\u0627\u0631 \u0630\u062E\u06CC\u0631\u0647 \u0646\u0645\u06CC\u200C\u0634\u0648\u0646\u062F\u061B \u0628\u0627 \u0632\u062F\u0646 \xAB\u0627\u0639\u0645\u0627\u0644 \u062F\u0631 \u0641\u0631\u0645\xBB \u062F\u0631 \u0641\u0631\u0645 \u0642\u0631\u0627\u0631 \u0645\u06CC\u200C\u06AF\u06CC\u0631\u0646\u062F \u0648 \u0634\u0645\u0627 \u0642\u0628\u0644 \u0627\u0632 \u0630\u062E\u06CC\u0631\u0647 \u0645\u06CC\u200C\u062A\u0648\u0627\u0646\u06CC\u062F \u0622\u0646\u200C\u0647\u0627 \u0631\u0627 \u0628\u0631\u0631\u0633\u06CC \u0648 \u0627\u0635\u0644\u0627\u062D \u06A9\u0646\u06CC\u062F. \u062F\u0642\u062A \u062E\u0648\u0627\u0646\u062F\u0646 \u0628\u0647 \u06A9\u06CC\u0641\u06CC\u062A \u0648 \u0646\u0648\u0631 \u0639\u06A9\u0633 \u0628\u0633\u062A\u06AF\u06CC \u062F\u0627\u0631\u062F\u061B \u0627\u06AF\u0631 \u0645\u0628\u0644\u063A \u062F\u0631 \u0639\u06A9\u0633 \u0631\u06CC\u0627\u0644 \u0628\u0627\u0634\u062F\u060C \u067E\u06CC\u0634\u0646\u0647\u0627\u062F \u0628\u0647 \u062A\u0648\u0645\u0627\u0646 \u062A\u0628\u062F\u06CC\u0644 \u0645\u06CC\u200C\u0634\u0648\u062F.</p>
    <p><b>\u062E\u0648\u0627\u0646\u062F\u0646 \u0627\u0642\u0644\u0627\u0645 \u0641\u0627\u06A9\u062A\u0648\u0631:</b> \u0628\u0639\u062F \u0627\u0632 \u062E\u0648\u0627\u0646\u062F\u0646 \u0639\u06A9\u0633 \u0641\u0627\u06A9\u062A\u0648\u0631\u060C \u0627\u06AF\u0631 \u0646\u0627\u0645 \u06A9\u0627\u0644\u0627\u0647\u0627 \u0648 \u0642\u06CC\u0645\u062A \u0647\u0631 \u0631\u062F\u06CC\u0641 \u0642\u0627\u0628\u0644 \u062A\u0634\u062E\u06CC\u0635 \u0628\u0627\u0634\u062F\u060C \u0641\u0647\u0631\u0633\u062A \u0627\u0642\u0644\u0627\u0645 \u0646\u0634\u0627\u0646 \u062F\u0627\u062F\u0647 \u0645\u06CC\u200C\u0634\u0648\u062F. \u0647\u0631 \u0642\u0644\u0645\u06CC \u0631\u0627 \u06A9\u0647 \u062E\u0648\u0627\u0633\u062A\u06CC\u062F \u0627\u0646\u062A\u062E\u0627\u0628 \u06A9\u0646\u06CC\u062F \u0648 \xAB\u062B\u0628\u062A \u0627\u0642\u0644\u0627\u0645 \u0627\u0646\u062A\u062E\u0627\u0628\u200C\u0634\u062F\u0647\xBB \u0631\u0627 \u0628\u0632\u0646\u06CC\u062F \u062A\u0627 \u0647\u0631 \u06A9\u062F\u0627\u0645 \u0628\u0647\u200C\u0639\u0646\u0648\u0627\u0646 \u06CC\u06A9 \u062E\u0631\u06CC\u062F \u062C\u062F\u0627\u06AF\u0627\u0646\u0647 \u062B\u0628\u062A \u0634\u0648\u062F. \u062F\u0642\u062A \u0622\u0646 \u0628\u0647 \u06A9\u06CC\u0641\u06CC\u062A \u0639\u06A9\u0633 \u0628\u0633\u062A\u06AF\u06CC \u062F\u0627\u0631\u062F\u061B \u0647\u0645\u06CC\u0634\u0647 \u0641\u0647\u0631\u0633\u062A \u0631\u0627 \u0628\u0631\u0631\u0633\u06CC \u06A9\u0646\u06CC\u062F.</p>
    <p><b>\u062F\u0633\u062A\u0647\u200C\u0628\u0646\u062F\u06CC \u0648 \u0628\u0648\u062F\u062C\u0647 \u0647\u0631 \u062F\u0633\u062A\u0647:</b> \u062F\u0631 \u0641\u0631\u0645 \u062B\u0628\u062A \u062E\u0631\u06CC\u062F \u0645\u06CC\u200C\u062A\u0648\u0627\u0646\u06CC\u062F \u062F\u0633\u062A\u0647\u200C\u0628\u0646\u062F\u06CC \u0631\u0627 \u0627\u0646\u062A\u062E\u0627\u0628 \u06A9\u0646\u06CC\u062F. \u062F\u0631 \u062A\u0646\u0638\u06CC\u0645\u0627\u062A\u060C \u062F\u0633\u062A\u0647\u200C\u0647\u0627 \u0648 \u0628\u0648\u062F\u062C\u0647 \u0647\u0631 \u062F\u0633\u062A\u0647 \u0631\u0627 \u062A\u0639\u06CC\u06CC\u0646 \u06A9\u0646\u06CC\u062F. \u062F\u0631 \u06AF\u0632\u0627\u0631\u0634\u060C \u0647\u0632\u06CC\u0646\u0647 \u0647\u0631 \u062F\u0633\u062A\u0647 \u0628\u0627 \u0628\u0648\u062F\u062C\u0647\u200C\u0627\u0634 \u0645\u0642\u0627\u06CC\u0633\u0647 \u0645\u06CC\u200C\u0634\u0648\u062F.</p>
    <p><b>\u0647\u0634\u062F\u0627\u0631 \u0633\u0642\u0641 \u062A\u0646\u062E\u0648\u0627\u0647:</b> \u062F\u0631 \u062A\u0646\u0638\u06CC\u0645\u0627\u062A \u062A\u0639\u06CC\u06CC\u0646 \u06A9\u0646\u06CC\u062F \u0648\u0642\u062A\u06CC \u0647\u0632\u06CC\u0646\u0647 \u062F\u0648\u0631\u0647 \u0628\u0647 \u0686\u0646\u062F \u062F\u0631\u0635\u062F \u062A\u0646\u062E\u0648\u0627\u0647 \u0631\u0633\u06CC\u062F \u0647\u0634\u062F\u0627\u0631 \u0646\u0645\u0627\u06CC\u0634 \u062F\u0627\u062F\u0647 \u0634\u0648\u062F (\u067E\u06CC\u0634\u200C\u0641\u0631\u0636 \u06F8\u06F0\u066A). \u0627\u06AF\u0631 \u0639\u062F\u062F \u0631\u0627 \u06F0 \u0628\u06AF\u0630\u0627\u0631\u06CC\u062F\u060C \u0647\u0634\u062F\u0627\u0631 \u062E\u0627\u0645\u0648\u0634 \u0645\u06CC\u200C\u0634\u0648\u062F.</p>
    <p><b>\u062E\u0631\u0648\u062C\u06CC PDF \u06AF\u0632\u0627\u0631\u0634:</b> \u062F\u0631 \u0635\u0641\u062D\u0647 \u06AF\u0632\u0627\u0631\u0634\u060C \u0628\u0627 \u062F\u06A9\u0645\u0647 \xAB\u062E\u0631\u0648\u062C\u06CC PDF \u06AF\u0632\u0627\u0631\u0634 \u062F\u0648\u0631\u0647\xBB\u060C \u0627\u0632 \u0628\u0627\u0632\u0647 \u0627\u0646\u062A\u062E\u0627\u0628\u200C\u0634\u062F\u0647 (\u0627\u0645\u0631\u0648\u0632\u060C \u0627\u06CC\u0646 \u0645\u0627\u0647 \u06CC\u0627 \u0647\u0645\u0647) \u06CC\u06A9 \u0641\u0627\u06CC\u0644 PDF \u0628\u0627 \u062E\u0644\u0627\u0635\u0647\u060C \u062F\u0633\u062A\u0647\u200C\u0647\u0627\u060C \u0641\u0631\u0648\u0634\u06AF\u0627\u0647\u200C\u0647\u0627 \u0648 \u0641\u0647\u0631\u0633\u062A \u062E\u0631\u06CC\u062F\u0647\u0627 \u0633\u0627\u062E\u062A\u0647 \u0645\u06CC\u200C\u0634\u0648\u062F.</p>
    <p><b>\u0628\u0631\u06AF\u0631\u062F\u0627\u0646\u062F\u0646 \u062D\u0630\u0641:</b> \u0628\u0639\u062F \u0627\u0632 \u062D\u0630\u0641 \u06CC\u06A9 \u062E\u0631\u06CC\u062F\u060C \u062A\u0627 \u06F8 \u062B\u0627\u0646\u06CC\u0647 \u062F\u06A9\u0645\u0647 \xAB\u0628\u0631\u06AF\u0631\u062F\u0627\u0646\u062F\u0646\xBB \u0646\u0645\u0627\u06CC\u0634 \u062F\u0627\u062F\u0647 \u0645\u06CC\u200C\u0634\u0648\u062F \u0648 \u062E\u0631\u06CC\u062F \u0648 \u0639\u06A9\u0633\u200C\u0647\u0627\u06CC \u0622\u0646 \u0628\u0631\u0645\u06CC\u200C\u06AF\u0631\u062F\u0646\u062F.</p>
    <p><b>\u06A9\u062F \u0645\u0644\u06CC / \u0634\u0645\u0627\u0631\u0647 \u0627\u0642\u062A\u0635\u0627\u062F\u06CC:</b> \u062F\u0631 \u0641\u0631\u0645 \u062B\u0628\u062A \u062E\u0631\u06CC\u062F\u060C \u0628\u0631\u0627\u06CC \u062E\u0631\u06CC\u062F \u062A\u06A9\u0645\u06CC\u0644\u200C\u0634\u062F\u0647 \u0648\u0627\u0631\u062F \u06A9\u0631\u062F\u0646 \u06A9\u062F \u0645\u0644\u06CC \u06CC\u0627 \u0634\u0645\u0627\u0631\u0647 \u0627\u0642\u062A\u0635\u0627\u062F\u06CC \u0641\u0631\u0648\u0634\u0646\u062F\u0647 \u0644\u0627\u0632\u0645 \u0627\u0633\u062A. \u062F\u0631 \u062B\u0628\u062A \u0635\u0648\u062A\u06CC \u0648 \u0627\u06A9\u0633\u0644 \u0647\u0645 \u0645\u06CC\u200C\u062A\u0648\u0627\u0646\u06CC\u062F \u0622\u0646 \u0631\u0627 \u0648\u0627\u0631\u062F \u06A9\u0646\u06CC\u062F.</p>
    <p><b>\u0648\u06CC\u062C\u062A \u0635\u0641\u062D\u0647 \u0627\u0635\u0644\u06CC \u0648 \u062D\u0627\u0644\u062A \u062A\u06CC\u0631\u0647:</b> \u062F\u0631 \u0635\u0641\u062D\u0647 \u0627\u0635\u0644\u06CC \u06AF\u0648\u0634\u06CC \u0645\u06CC\u200C\u062A\u0648\u0627\u0646\u06CC\u062F \u0648\u06CC\u062C\u062A \xAB\u062A\u0646\u062E\u0648\u0627\u0647 \u0645\u0646\xBB \u0631\u0627 \u0627\u0636\u0627\u0641\u0647 \u06A9\u0646\u06CC\u062F \u062A\u0627 \u0645\u0627\u0646\u062F\u0647\u060C \u0648\u0636\u0639\u06CC\u062A\u060C \u062F\u0631\u0635\u062F \u0645\u0635\u0631\u0641\u060C \u062A\u0646\u062E\u0648\u0627\u0647 \u0648 \u0647\u0632\u06CC\u0646\u0647 \u062F\u0648\u0631\u0647\u060C \u062A\u0639\u062F\u0627\u062F \u062E\u0631\u06CC\u062F\u0647\u0627\u06CC \u062F\u0648\u0631\u0647\u060C \u062E\u0631\u06CC\u062F\u0647\u0627\u06CC \u062F\u0631 \u0627\u0646\u062A\u0638\u0627\u0631\u060C \u062E\u0631\u06CC\u062F \u0627\u0645\u0631\u0648\u0632 \u0648 \u0622\u062E\u0631\u06CC\u0646 \u062E\u0631\u06CC\u062F \u0631\u0627 \u0628\u0628\u06CC\u0646\u06CC\u062F. \u062D\u0627\u0644\u062A \u0646\u0645\u0627\u06CC\u0634 (\u0631\u0648\u0634\u0646\u060C \u062A\u06CC\u0631\u0647 \u06CC\u0627 \u0647\u0645\u0627\u0647\u0646\u06AF \u0628\u0627 \u06AF\u0648\u0634\u06CC) \u062F\u0631 \u062A\u0646\u0638\u06CC\u0645\u0627\u062A \u0627\u0646\u062A\u062E\u0627\u0628 \u0645\u06CC\u200C\u0634\u0648\u062F.</p>
    <p><b>\u0627\u06A9\u0633\u0644:</b> \u0641\u0627\u06CC\u0644 \u0648\u0631\u0648\u062F \u0628\u0627\u06CC\u062F \u0633\u062A\u0648\u0646\u200C\u0647\u0627\u06CC \xAB\u0646\u0627\u0645 \u062E\u0631\u06CC\u062F\xBB\u060C \xAB\u0648\u0627\u062D\u062F\xBB \u0648 \xAB\u06A9\u062F \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u062E\u0631\u06CC\u062F\xBB \u062F\u0627\u0634\u062A\u0647 \u0628\u0627\u0634\u062F. \u0633\u062A\u0648\u0646\u200C\u0647\u0627\u06CC \u0627\u062E\u062A\u06CC\u0627\u0631\u06CC \xAB\u062F\u0633\u062A\u0647\u200C\u0628\u0646\u062F\u06CC\xBB \u0648 \xAB\u06A9\u062F \u0645\u0644\u06CC / \u0634\u0645\u0627\u0631\u0647 \u0627\u0642\u062A\u0635\u0627\u062F\u06CC\xBB \u0647\u0645 \u062E\u0648\u0627\u0646\u062F\u0647 \u0648 \u062F\u0631 \u062E\u0631\u0648\u062C\u06CC \u0627\u06A9\u0633\u0644 \u0646\u0648\u0634\u062A\u0647 \u0645\u06CC\u200C\u0634\u0648\u0646\u062F. \u0631\u062F\u06CC\u0641\u200C\u0647\u0627\u06CC \u0628\u062F\u0648\u0646 \u0642\u06CC\u0645\u062A \u062F\u0631 \u0627\u0646\u062A\u0638\u0627\u0631 \u062A\u06A9\u0645\u06CC\u0644 \u062B\u0628\u062A \u0645\u06CC\u200C\u0634\u0648\u0646\u062F.</p>
    <p><b>\u067E\u0634\u062A\u06CC\u0628\u0627\u0646\u200C\u06AF\u06CC\u0631\u06CC:</b> \u062F\u0627\u062F\u0647\u200C\u0647\u0627 \u0648 \u0639\u06A9\u0633\u200C\u0647\u0627 \u0641\u0642\u0637 \u0631\u0648\u06CC \u0647\u0645\u06CC\u0646 \u06AF\u0648\u0634\u06CC \u0630\u062E\u06CC\u0631\u0647 \u0645\u06CC\u200C\u0634\u0648\u0646\u062F. \u067E\u06CC\u0634 \u0627\u0632 \u062D\u0630\u0641 \u0628\u0631\u0646\u0627\u0645\u0647 \u06CC\u0627 \u062A\u063A\u06CC\u06CC\u0631 \u06AF\u0648\u0634\u06CC\u060C \u0627\u0632 \xAB\u067E\u0634\u062A\u06CC\u0628\u0627\u0646 \u06A9\u0627\u0645\u0644\xBB \u0627\u0633\u062A\u0641\u0627\u062F\u0647 \u06A9\u0646\u06CC\u062F.</p>`;
    openModal("modal-about");
  }
  var DAY_MS = 24 * 60 * 60 * 1e3;
  function trialInfo() {
    const start = Date.parse(state.trialStartAt || "");
    const validStart = Number.isFinite(start) ? Math.min(start, Date.now()) : Date.now();
    const end = validStart + TRIAL_DAYS * DAY_MS;
    const msLeft = end - Date.now();
    const daysLeft = msLeft > 0 ? Math.ceil(msLeft / DAY_MS) : 0;
    return { active: daysLeft > 0, daysLeft, endAt: new Date(end).toISOString() };
  }
  function isLifetimeActive() {
    return !!(state.lifetime && state.lifetime.active);
  }
  function isPaid() {
    return isLifetimeActive() || !!state.sub.active;
  }
  function canAddPurchase() {
    return isPaid() || trialInfo().active;
  }
  function subStatusText() {
    if (isLifetimeActive()) {
      return "\u062E\u0631\u06CC\u062F \u06A9\u0627\u0645\u0644 \u0628\u0631\u0646\u0627\u0645\u0647 \u0641\u0639\u0627\u0644 \u0627\u0633\u062A \u2014 \u0647\u0645\u0647 \u0627\u0645\u06A9\u0627\u0646\u0627\u062A \u062F\u0631 \u062F\u0633\u062A\u0631\u0633 \u0627\u0633\u062A.";
    }
    if (state.sub.active) {
      const plan = Object.values(SUBSCRIPTION_PRODUCTS).find((p) => p.id === state.sub.productId);
      return "\u0627\u0634\u062A\u0631\u0627\u06A9 \u0641\u0639\u0627\u0644 \u0627\u0633\u062A" + (plan ? " \u2014 \u067E\u0644\u0646 " + plan.label : "");
    }
    const t = trialInfo();
    if (t.active) return `\u062F\u0648\u0631\u0647 \u0622\u0632\u0645\u0627\u06CC\u0634\u06CC: ${fmtNum(t.daysLeft)} \u0631\u0648\u0632 \u0627\u0632 ${fmtNum(TRIAL_DAYS)} \u0631\u0648\u0632 \u0628\u0627\u0642\u06CC \u0645\u0627\u0646\u062F\u0647 \u0627\u0633\u062A.`;
    return "\u062F\u0648\u0631\u0647 \u0622\u0632\u0645\u0627\u06CC\u0634\u06CC \u062A\u0645\u0627\u0645 \u0634\u062F\u0647 \u0627\u0633\u062A. \u0628\u0631\u0627\u06CC \u062B\u0628\u062A \u062E\u0631\u06CC\u062F \u062C\u062F\u06CC\u062F \u0627\u0634\u062A\u0631\u0627\u06A9 \u06CC\u0627 \u062E\u0631\u06CC\u062F \u06A9\u0627\u0645\u0644 \u062A\u0647\u06CC\u0647 \u06A9\u0646\u06CC\u062F.";
  }
  function renderTrialAlert() {
    const el = $("trial-alert");
    if (!el) return;
    if (isPaid()) {
      el.classList.add("hidden");
      el.innerHTML = "";
      return;
    }
    const t = trialInfo();
    const text = t.active ? `${fmtNum(t.daysLeft)} \u0631\u0648\u0632 \u0627\u0632 \u062F\u0648\u0631\u0647 \u0622\u0632\u0645\u0627\u06CC\u0634\u06CC ${fmtNum(TRIAL_DAYS)} \u0631\u0648\u0632\u0647 \u0628\u0627\u0642\u06CC \u0645\u0627\u0646\u062F\u0647 \u0627\u0633\u062A.` : "\u062F\u0648\u0631\u0647 \u0622\u0632\u0645\u0627\u06CC\u0634\u06CC \u062A\u0645\u0627\u0645 \u0634\u062F\u0647 \u0627\u0633\u062A. \u0628\u0631\u0627\u06CC \u062B\u0628\u062A \u062E\u0631\u06CC\u062F \u062C\u062F\u06CC\u062F \u0627\u0634\u062A\u0631\u0627\u06A9 \u06CC\u0627 \u062E\u0631\u06CC\u062F \u06A9\u0627\u0645\u0644 \u062A\u0647\u06CC\u0647 \u06A9\u0646\u06CC\u062F.";
    el.innerHTML = `<span>${esc2(text)}</span><button type="button" class="btn small primary backup-btn" data-action="show-subscription">\u0627\u0634\u062A\u0631\u0627\u06A9</button>`;
    el.classList.remove("hidden");
  }
  function priceTextFor(plan) {
    const fromBazaar = state.prices && state.prices[plan.id];
    return String(fromBazaar || plan.price || "").trim();
  }
  function renderPlanButtons() {
    const monthly = $("buy-monthly");
    if (monthly) {
      const price = priceTextFor(SUBSCRIPTION_PRODUCTS.monthly);
      monthly.textContent = "\u062E\u0631\u06CC\u062F \u0627\u0634\u062A\u0631\u0627\u06A9 \u0645\u0627\u0647\u0627\u0646\u0647" + (price ? " \u2014 " + price : "");
    }
    const yearly = $("buy-yearly");
    if (yearly) {
      const price = priceTextFor(SUBSCRIPTION_PRODUCTS.yearly);
      yearly.textContent = "\u062E\u0631\u06CC\u062F \u0627\u0634\u062A\u0631\u0627\u06A9 \u0633\u0627\u0644\u0627\u0646\u0647" + (price ? " \u2014 " + price : "");
    }
    const lifetime = $("buy-lifetime");
    if (lifetime) {
      const price = priceTextFor(LIFETIME_PRODUCT);
      lifetime.textContent = price ? `${LIFETIME_PRODUCT.label} \u2014 ${price}` : LIFETIME_PRODUCT.label;
    }
  }
  function renderSubscriptionUI() {
    const el = $("sub-status");
    if (el) el.textContent = subStatusText();
    renderPlanButtons();
    const plans = $("sub-plans");
    if (plans) plans.classList.toggle("hidden", isPaid());
    renderTrialAlert();
  }
  function startSubscriptionWatch() {
    setInterval(() => {
      if (!document.hidden) renderSubscriptionUI();
    }, 60 * 1e3);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) return;
      renderSubscriptionUI();
      if (isNativeBilling()) refreshBillingStatus({ silent: true }).catch(() => {
      });
    });
  }
  function setSubModalStatus(msg) {
    const el = $("sub-modal-status");
    if (el) el.textContent = msg || "";
  }
  function billingErrorText(err) {
    const raw = String(err && (err.code || err.message) || err || "");
    const code = raw.toLowerCase();
    if (code.includes("not_configured")) return "\u0641\u0631\u0648\u0634\u06AF\u0627\u0647 \u0647\u0646\u0648\u0632 \u062A\u0646\u0638\u06CC\u0645 \u0646\u0634\u062F\u0647 \u0627\u0633\u062A. \u0644\u0637\u0641\u0627\u064B \u0628\u0639\u062F\u0627\u064B \u062F\u0648\u0628\u0627\u0631\u0647 \u0627\u0645\u062A\u062D\u0627\u0646 \u06A9\u0646\u06CC\u062F.";
    if (code.includes("canceled")) return "\u062E\u0631\u06CC\u062F \u0644\u063A\u0648 \u0634\u062F.";
    if (code.includes("not_native")) return "\u062E\u0631\u06CC\u062F \u0641\u0642\u0637 \u062F\u0631 \u0646\u0633\u062E\u0647 \u0627\u0646\u062F\u0631\u0648\u06CC\u062F \u0645\u0645\u06A9\u0646 \u0627\u0633\u062A.";
    if (code.includes("busy")) return "\u06CC\u06A9 \u062E\u0631\u06CC\u062F \u062F\u0631 \u062D\u0627\u0644 \u0627\u0646\u062C\u0627\u0645 \u0627\u0633\u062A. \u06A9\u0645\u06CC \u0635\u0628\u0631 \u06A9\u0646\u06CC\u062F.";
    if (code.includes("bazaar") || code.includes("connection") || code.includes("poolakey")) {
      return "\u0627\u062A\u0635\u0627\u0644 \u0628\u0647 \u06A9\u0627\u0641\u0647\u200C\u0628\u0627\u0632\u0627\u0631 \u0628\u0631\u0642\u0631\u0627\u0631 \u0646\u0634\u062F. \u0645\u0637\u0645\u0626\u0646 \u0634\u0648\u06CC\u062F \u06A9\u0627\u0641\u0647\u200C\u0628\u0627\u0632\u0627\u0631 \u0631\u0648\u06CC \u06AF\u0648\u0634\u06CC \u0646\u0635\u0628 \u0627\u0633\u062A \u0648 \u0628\u0631\u0646\u0627\u0645\u0647 \u0627\u0632 \u06A9\u0627\u0641\u0647\u200C\u0628\u0627\u0632\u0627\u0631 \u0646\u0635\u0628 \u0634\u062F\u0647 \u0627\u0633\u062A.";
    }
    return "\u062E\u0631\u06CC\u062F \u0627\u0646\u062C\u0627\u0645 \u0646\u0634\u062F. \u0644\u0637\u0641\u0627\u064B \u062F\u0648\u0628\u0627\u0631\u0647 \u0627\u0645\u062A\u062D\u0627\u0646 \u06A9\u0646\u06CC\u062F.";
  }
  function openSubscriptionModal(reason) {
    const t = trialInfo();
    const textEl = $("sub-modal-text");
    if (textEl) {
      if (isLifetimeActive()) {
        textEl.textContent = "\u062E\u0631\u06CC\u062F \u06A9\u0627\u0645\u0644 \u0628\u0631\u0646\u0627\u0645\u0647 \u0641\u0639\u0627\u0644 \u0627\u0633\u062A \u0648 \u0647\u0645\u0647 \u0627\u0645\u06A9\u0627\u0646\u0627\u062A \u0628\u0631\u0646\u0627\u0645\u0647 \u0628\u0631\u0627\u06CC \u0647\u0645\u06CC\u0634\u0647 \u062F\u0631 \u062F\u0633\u062A\u0631\u0633 \u0627\u0633\u062A.";
      } else if (state.sub.active) {
        textEl.textContent = "\u0627\u0634\u062A\u0631\u0627\u06A9 \u0634\u0645\u0627 \u0641\u0639\u0627\u0644 \u0627\u0633\u062A \u0648 \u0647\u0645\u0647 \u0627\u0645\u06A9\u0627\u0646\u0627\u062A \u0628\u0631\u0646\u0627\u0645\u0647 \u062F\u0631 \u062F\u0633\u062A\u0631\u0633 \u0627\u0633\u062A.";
      } else if (t.active) {
        textEl.textContent = `${fmtNum(t.daysLeft)} \u0631\u0648\u0632 \u0627\u0632 \u062F\u0648\u0631\u0647 \u0622\u0632\u0645\u0627\u06CC\u0634\u06CC ${fmtNum(TRIAL_DAYS)} \u0631\u0648\u0632\u0647 \u0628\u0627\u0642\u06CC \u0645\u0627\u0646\u062F\u0647 \u0627\u0633\u062A. \u0645\u06CC\u200C\u062A\u0648\u0627\u0646\u06CC\u062F \u0627\u0632 \u0647\u0645\u06CC\u0646 \u062D\u0627\u0644\u0627 \u0627\u0634\u062A\u0631\u0627\u06A9 \u062A\u0647\u06CC\u0647 \u06A9\u0646\u06CC\u062F \u06CC\u0627 \u0628\u0631\u0646\u0627\u0645\u0647 \u0631\u0627 \u06A9\u0627\u0645\u0644 \u0628\u062E\u0631\u06CC\u062F.`;
      } else if (reason === "locked") {
        textEl.textContent = `\u062F\u0648\u0631\u0647 \u0622\u0632\u0645\u0627\u06CC\u0634\u06CC ${fmtNum(TRIAL_DAYS)} \u0631\u0648\u0632\u0647 \u062A\u0645\u0627\u0645 \u0634\u062F\u0647 \u0627\u0633\u062A. \u0628\u0631\u0627\u06CC \u062B\u0628\u062A \u062E\u0631\u06CC\u062F \u062C\u062F\u06CC\u062F \u0627\u0634\u062A\u0631\u0627\u06A9 \u062A\u0647\u06CC\u0647 \u06A9\u0646\u06CC\u062F \u06CC\u0627 \u0628\u0631\u0646\u0627\u0645\u0647 \u0631\u0627 \u06A9\u0627\u0645\u0644 \u0628\u062E\u0631\u06CC\u062F. \u062F\u06CC\u062F\u0646 \u062E\u0631\u06CC\u062F\u0647\u0627\u060C \u06AF\u0632\u0627\u0631\u0634 \u0648 \u067E\u0634\u062A\u06CC\u0628\u0627\u0646\u200C\u06AF\u06CC\u0631\u06CC \u0647\u0645\u0686\u0646\u0627\u0646 \u0622\u0632\u0627\u062F \u0627\u0633\u062A.`;
      } else {
        textEl.textContent = `\u062F\u0648\u0631\u0647 \u0622\u0632\u0645\u0627\u06CC\u0634\u06CC ${fmtNum(TRIAL_DAYS)} \u0631\u0648\u0632\u0647 \u062A\u0645\u0627\u0645 \u0634\u062F\u0647 \u0627\u0633\u062A. \u0628\u0631\u0627\u06CC \u062B\u0628\u062A \u062E\u0631\u06CC\u062F \u062C\u062F\u06CC\u062F \u0627\u0634\u062A\u0631\u0627\u06A9 \u062A\u0647\u06CC\u0647 \u06A9\u0646\u06CC\u062F \u06CC\u0627 \u0628\u0631\u0646\u0627\u0645\u0647 \u0631\u0627 \u06A9\u0627\u0645\u0644 \u0628\u062E\u0631\u06CC\u062F.`;
      }
    }
    setSubModalStatus(isPaid() ? subStatusText() : "");
    openModal("modal-subscription");
  }
  async function saveSubState() {
    try {
      await db_default.setSetting("subActive", !!state.sub.active);
      await db_default.setSetting("subProductId", state.sub.productId || "");
      await db_default.setSetting("subOrderId", state.sub.orderId || "");
      await db_default.setSetting("subCheckedAt", state.sub.checkedAt || "");
      await db_default.setSetting("lifetimeActive", !!state.lifetime.active);
      await db_default.setSetting("lifetimeProductId", state.lifetime.productId || "");
      await db_default.setSetting("lifetimeOrderId", state.lifetime.orderId || "");
      await db_default.setSetting("lifetimeCheckedAt", state.lifetime.checkedAt || "");
    } catch (err) {
      console.warn("save subscription failed", err);
    }
  }
  async function initTrialAndSub() {
    try {
      let trialStartAt = await db_default.getSetting("trialStartAt", "");
      if (!trialStartAt || !Number.isFinite(Date.parse(trialStartAt))) {
        trialStartAt = nowIso();
        await db_default.setSetting("trialStartAt", trialStartAt);
      }
      state.trialStartAt = trialStartAt;
      state.sub = {
        active: !!await db_default.getSetting("subActive", false),
        productId: await db_default.getSetting("subProductId", ""),
        orderId: await db_default.getSetting("subOrderId", ""),
        checkedAt: await db_default.getSetting("subCheckedAt", "")
      };
      state.lifetime = {
        active: !!await db_default.getSetting("lifetimeActive", false),
        productId: await db_default.getSetting("lifetimeProductId", ""),
        orderId: await db_default.getSetting("lifetimeOrderId", ""),
        checkedAt: await db_default.getSetting("lifetimeCheckedAt", "")
      };
    } catch (err) {
      console.warn("init trial failed", err);
    }
    if (isNativeBilling()) {
      refreshBillingStatus({ silent: true }).catch(() => {
      });
    }
  }
  async function refreshBillingStatus({ silent } = {}) {
    const res = await fetchBillingStatus();
    if (res && res.verified) {
      const at = nowIso();
      const lifetime = !!res.lifetime;
      state.lifetime = {
        active: lifetime,
        productId: lifetime ? res.productId || "" : "",
        orderId: lifetime ? res.orderId || "" : "",
        checkedAt: at
      };
      state.sub = {
        active: !!res.active && !lifetime,
        productId: lifetime ? "" : res.productId || "",
        orderId: lifetime ? "" : res.orderId || "",
        checkedAt: at
      };
      if (res.prices && typeof res.prices === "object") state.prices = res.prices;
      await saveSubState();
      renderSubscriptionUI();
      if (state.view === "settings") fillSettingsForm();
      if (!silent) setSubModalStatus(res.active ? subStatusText() : "\u0627\u0634\u062A\u0631\u0627\u06A9 \u06CC\u0627 \u062E\u0631\u06CC\u062F \u0641\u0639\u0627\u0644\u06CC \u067E\u06CC\u062F\u0627 \u0646\u0634\u062F.");
      return res;
    }
    if (!silent && res && res.error) {
      const msg = billingErrorText(res.error);
      setSubModalStatus(msg);
      showToast(msg);
    }
    return res;
  }
  async function buySubscription(planKey) {
    const plan = SUBSCRIPTION_PRODUCTS[planKey];
    if (!plan) return;
    if (!isNativeBilling()) {
      setSubModalStatus("\u062E\u0631\u06CC\u062F \u0641\u0642\u0637 \u062F\u0631 \u0646\u0633\u062E\u0647 \u0627\u0646\u062F\u0631\u0648\u06CC\u062F \u0645\u0645\u06A9\u0646 \u0627\u0633\u062A.");
      return;
    }
    if (state.billingBusy) return;
    state.billingBusy = true;
    setSubModalStatus("\u062F\u0631 \u062D\u0627\u0644 \u0627\u062A\u0635\u0627\u0644 \u0628\u0647 \u06A9\u0627\u0641\u0647\u200C\u0628\u0627\u0632\u0627\u0631...");
    try {
      const res = await purchaseSubscription(plan.id);
      if (res && res.ok) {
        state.sub = {
          active: true,
          productId: res.productId || plan.id,
          orderId: res.orderId || "",
          checkedAt: nowIso()
        };
        await saveSubState();
        setSubModalStatus("\u0627\u0634\u062A\u0631\u0627\u06A9 \u0628\u0627 \u0645\u0648\u0641\u0642\u06CC\u062A \u0641\u0639\u0627\u0644 \u0634\u062F. \u0627\u0632 \u062E\u0631\u06CC\u062F \u0634\u0645\u0627 \u0633\u067E\u0627\u0633\u06AF\u0632\u0627\u0631\u06CC\u0645.");
        renderSubscriptionUI();
        showToast("\u0627\u0634\u062A\u0631\u0627\u06A9 \u0641\u0639\u0627\u0644 \u0634\u062F.");
        closeModalEl($("modal-subscription"));
        if (state.view === "settings") fillSettingsForm();
        if (state.view === "dashboard") renderDashboard();
      } else {
        setSubModalStatus("\u062E\u0631\u06CC\u062F \u06A9\u0627\u0645\u0644 \u0646\u0634\u062F.");
      }
    } catch (err) {
      setSubModalStatus(billingErrorText(err));
    } finally {
      state.billingBusy = false;
    }
  }
  async function buyLifetime() {
    if (!isNativeBilling()) {
      setSubModalStatus("\u062E\u0631\u06CC\u062F \u0641\u0642\u0637 \u062F\u0631 \u0646\u0633\u062E\u0647 \u0627\u0646\u062F\u0631\u0648\u06CC\u062F \u0645\u0645\u06A9\u0646 \u0627\u0633\u062A.");
      return;
    }
    if (state.billingBusy) return;
    state.billingBusy = true;
    setSubModalStatus("\u062F\u0631 \u062D\u0627\u0644 \u0627\u062A\u0635\u0627\u0644 \u0628\u0647 \u06A9\u0627\u0641\u0647\u200C\u0628\u0627\u0632\u0627\u0631...");
    try {
      const res = await purchaseLifetime(LIFETIME_PRODUCT.id);
      if (res && res.ok) {
        state.lifetime = {
          active: true,
          productId: res.productId || LIFETIME_PRODUCT.id,
          orderId: res.orderId || "",
          checkedAt: nowIso()
        };
        state.sub = { active: false, productId: "", orderId: "", checkedAt: nowIso() };
        await saveSubState();
        setSubModalStatus("\u062E\u0631\u06CC\u062F \u06A9\u0627\u0645\u0644 \u0628\u0627 \u0645\u0648\u0641\u0642\u06CC\u062A \u0627\u0646\u062C\u0627\u0645 \u0634\u062F. \u0627\u0632 \u062E\u0631\u06CC\u062F \u0634\u0645\u0627 \u0633\u067E\u0627\u0633\u06AF\u0632\u0627\u0631\u06CC\u0645.");
        renderSubscriptionUI();
        showToast("\u062E\u0631\u06CC\u062F \u06A9\u0627\u0645\u0644 \u0628\u0631\u0646\u0627\u0645\u0647 \u0641\u0639\u0627\u0644 \u0634\u062F.");
        closeModalEl($("modal-subscription"));
        if (state.view === "settings") fillSettingsForm();
        if (state.view === "dashboard") renderDashboard();
      } else {
        setSubModalStatus("\u062E\u0631\u06CC\u062F \u06A9\u0627\u0645\u0644 \u0646\u0634\u062F.");
      }
    } catch (err) {
      setSubModalStatus(billingErrorText(err));
    } finally {
      state.billingBusy = false;
    }
  }
  async function onDocumentClick(e) {
    if (!(e.target instanceof Element)) return;
    const rangeBtn = e.target.closest("#report-range [data-range]");
    if (rangeBtn) {
      state.reportRange = rangeBtn.dataset.range;
      renderReports();
      return;
    }
    const navBtn = e.target.closest("[data-nav]");
    if (navBtn) {
      const target = navBtn.dataset.nav;
      if (target === state.view) return;
      if (state.view === "form" && state.formDirty) {
        openConfirm("\u062F\u0648\u0631 \u0631\u06CC\u062E\u062A\u0646 \u062A\u063A\u06CC\u06CC\u0631\u0627\u062A\u061F", "\u062A\u063A\u06CC\u06CC\u0631\u0627\u062A \u0630\u062E\u06CC\u0631\u0647\u200C\u0646\u0634\u062F\u0647 \u0627\u0632 \u0628\u06CC\u0646 \u0645\u06CC\u200C\u0631\u0648\u062F.", "\u062F\u0648\u0631 \u0628\u0631\u06CC\u0632", () => switchView(target));
        return;
      }
      switchView(target);
      return;
    }
    const el = e.target.closest("[data-action]");
    if (!el) return;
    const action = el.dataset.action;
    try {
      switch (action) {
        case "new-voice":
          openForm(null, { voice: true });
          break;
        case "new-manual":
          openForm(null);
          break;
        case "new-photo":
          openForm(null, { photo: true });
          break;
        case "show-import":
          showImportModal();
          break;
        case "filter-pending":
          $("search-input").value = "";
          $("filter-status").value = "pending";
          switchView("list");
          break;
        case "go-list":
          $("search-input").value = "";
          $("filter-status").value = "all";
          switchView("list");
          break;
        case "close-form":
          closeForm();
          break;
        case "save-settings":
          await saveSettings();
          break;
        case "add-category":
          addCategoryRow();
          break;
        case "remove-category":
          removeCategoryRow(Number(el.dataset.idx));
          break;
        case "export-pdf":
          await exportPdfFlow();
          break;
        case "undo-delete":
          await undoDelete();
          break;
        case "apply-ocr-items":
          await applyOcrItems();
          break;
        case "export-excel":
          await exportExcelFlow();
          break;
        case "show-template":
          await templateFlow();
          break;
        case "export-json":
          await exportJsonFlow();
          break;
        case "import-json":
          $("json-input").click();
          break;
        case "show-about":
          showAbout();
          break;
        case "show-subscription":
          openSubscriptionModal("info");
          break;
        case "buy-sub":
          await buySubscription(el.dataset.product);
          break;
        case "buy-lifetime":
          await buyLifetime();
          break;
        case "refresh-sub":
          await refreshBillingStatus({ silent: false });
          break;
        case "clear-all":
          confirmClearAll();
          break;
        case "close-modal":
          closeModalEl(el.closest(".modal"));
          break;
        case "do-import":
          await doImportClick();
          break;
        case "toggle-voice":
          await toggleVoice();
          break;
        case "parse-text":
          parseTyped();
          break;
        case "open-date-picker":
          openDatePicker();
          break;
        case "date-prev":
          moveDatePicker(-1);
          break;
        case "date-next":
          moveDatePicker(1);
          break;
        case "pick-date":
          pickDate(Number(el.dataset.day));
          break;
        case "pick-today":
          pickToday();
          break;
        case "pick-camera":
          await pickPhotosFlow(el.dataset.kind || "invoice", "camera");
          break;
        case "pick-gallery":
          await pickPhotosFlow(el.dataset.kind || "invoice", "gallery");
          break;
        case "duplicate-purchase":
          openDuplicatePurchase(el.dataset.id);
          break;
        case "complete-purchase":
          await completePurchase(el.dataset.id);
          break;
        case "export-filtered":
          await exportFilteredFlow();
          break;
        case "open-purchase":
          openForm(el.dataset.id);
          break;
        case "open-photo":
          openPhotoModal(el.dataset.id);
          break;
        case "remove-photo":
          removeDraftPhoto(el.dataset.id);
          break;
        case "delete-photo":
          deletePhotoFromModal();
          break;
        case "apply-ocr":
          applyOcrSuggestion();
          break;
        case "dismiss-ocr":
          dismissOcr();
          break;
        case "delete-current":
          confirmDeleteCurrent();
          break;
        case "confirm-no":
          closeModalEl($("modal-confirm"));
          break;
        case "confirm-yes": {
          const cb = state.confirmCallback;
          closeModalEl($("modal-confirm"));
          if (cb) await cb();
          break;
        }
        default:
          break;
      }
    } catch (err) {
      console.error("action failed", action, err);
      showToast(err && err.message ? err.message : "\u062E\u0637\u0627\u06CC\u06CC \u0631\u062E \u062F\u0627\u062F.");
    }
  }
  function onKeyDown(e) {
    if (e.key !== "Escape") return;
    const modals = $$(".modal").filter((m) => !m.classList.contains("hidden"));
    if (!modals.length) return;
    const top = modals[modals.length - 1];
    closeModalEl(top);
  }
  function bindEvents() {
    $("purchase-form").addEventListener("submit", saveForm);
    $("purchase-form").addEventListener("input", onFormInput);
    $("file-camera").addEventListener("change", onPhotoInputChange);
    $("file-gallery").addEventListener("change", onPhotoInputChange);
    $("excel-input").addEventListener("change", onExcelInputChange);
    $("import-skip-dupes").addEventListener("change", updateImportButton);
    $("photo-kind-edit").addEventListener("change", onPhotoKindChange);
    $("json-input").addEventListener("change", onJsonInputChange);
    $("search-input").addEventListener("input", renderList);
    $("filter-status").addEventListener("change", renderList);
    $("voice-text").addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        parseTyped();
      }
    });
    document.addEventListener("click", onDocumentClick);
    document.addEventListener("keydown", onKeyDown);
  }
  function registerServiceWorker() {
    if (isNativePlatform()) return;
    if (!("serviceWorker" in navigator)) return;
    if (!["https:", "http:"].includes(location.protocol)) return;
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch((err) => console.warn("SW registration failed", err));
    });
  }
  async function init() {
    try {
      const [purchases, budget, period, lastBackupAt, warnThreshold, theme, categories] = await Promise.all([
        db_default.all("purchases"),
        db_default.getSetting("budget", 0),
        db_default.getSetting("periodStart", "month"),
        db_default.getSetting("lastBackupAt", ""),
        db_default.getSetting("warnThreshold", 80),
        db_default.getSetting("theme", "system"),
        db_default.getSetting("categories", null)
      ]);
      state.purchases = purchases.map(normalizePurchase);
      sortPurchases();
      const wt = Number(warnThreshold);
      state.settings = {
        budget: Math.max(0, Number(budget) || 0),
        periodStart: ["month", "monthly", "all"].includes(period) ? period : "month",
        lastBackupAt: lastBackupAt && Number.isFinite(new Date(lastBackupAt).getTime()) ? String(lastBackupAt) : "",
        warnThreshold: Number.isFinite(wt) && wt >= 0 && wt <= 100 ? Math.round(wt) : 80,
        theme: ["system", "light", "dark"].includes(theme) ? theme : "system",
        categories: normalizeCategories(categories)
      };
    } catch (err) {
      console.error("init db failed", err);
      showToast("\u062E\u0637\u0627 \u062F\u0631 \u0628\u0627\u0632 \u06A9\u0631\u062F\u0646 \u062F\u06CC\u062A\u0627\u0628\u06CC\u0633 \u0645\u062D\u0644\u06CC.");
    }
    await initTrialAndSub();
    applyTheme(state.settings.theme || "system");
    setSpeechHandlers(speechHandlers);
    bindEvents();
    switchView("dashboard");
    startSubscriptionWatch();
    if (navigator.storage && typeof navigator.storage.persist === "function") {
      navigator.storage.persist().catch(() => {
      });
    }
    registerServiceWorker();
  }
  init();
})();
/*! Bundled license information:

@capacitor/core/dist/index.js:
  (*! Capacitor: https://capacitorjs.com/ - MIT License *)
*/
