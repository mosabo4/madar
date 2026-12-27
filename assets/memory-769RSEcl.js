var e=`#!/usr/bin/env node
// أداة الذاكرة المشتركة. مبنية من كود الموقع (tool/ و src/core/)، فلا تعدّلها هنا.
// الاستعمال: node system/tools/memory.mjs help
//
// فيها مكتبة yaml، وهذه رخصتها:
// Copyright Eemeli Aro <eemeli@gmail.com>
//
// Permission to use, copy, modify, and/or distribute this software for any purpose
// with or without fee is hereby granted, provided that the above copyright notice
// and this permission notice appear in all copies.
//
// THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
// REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND
// FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
// INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS
// OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER
// TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF
// THIS SOFTWARE.
import { createRequire } from "node:module";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
// \\0rolldown/runtime.js
var __commonJSMin = (cb, mod) => () => (mod || (cb((mod = { exports: {} }).exports, mod, mod.exports), cb = null), mod.exports);
var __require = /* #__PURE__ */ (() => createRequire(import.meta.url))();
// node_modules/yaml/dist/nodes/identity.js
var require_identity = /* @__PURE__ */ __commonJSMin(((exports) => {
	var ALIAS = Symbol.for("yaml.alias");
	var DOC = Symbol.for("yaml.document");
	var MAP = Symbol.for("yaml.map");
	var PAIR = Symbol.for("yaml.pair");
	var SCALAR = Symbol.for("yaml.scalar");
	var SEQ = Symbol.for("yaml.seq");
	var NODE_TYPE = Symbol.for("yaml.node.type");
	var isAlias = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === ALIAS;
	var isDocument = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === DOC;
	var isMap = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === MAP;
	var isPair = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === PAIR;
	var isScalar = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SCALAR;
	var isSeq = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SEQ;
	function isCollection(node) {
		if (node && typeof node === "object") switch (node[NODE_TYPE]) {
			case MAP:
			case SEQ: return true;
		}
		return false;
	}
	function isNode(node) {
		if (node && typeof node === "object") switch (node[NODE_TYPE]) {
			case ALIAS:
			case MAP:
			case SCALAR:
			case SEQ: return true;
		}
		return false;
	}
	var hasAnchor = (node) => (isScalar(node) || isCollection(node)) && !!node.anchor;
	exports.ALIAS = ALIAS;
	exports.DOC = DOC;
	exports.MAP = MAP;
	exports.NODE_TYPE = NODE_TYPE;
	exports.PAIR = PAIR;
	exports.SCALAR = SCALAR;
	exports.SEQ = SEQ;
	exports.hasAnchor = hasAnchor;
	exports.isAlias = isAlias;
	exports.isCollection = isCollection;
	exports.isDocument = isDocument;
	exports.isMap = isMap;
	exports.isNode = isNode;
	exports.isPair = isPair;
	exports.isScalar = isScalar;
	exports.isSeq = isSeq;
}));
// node_modules/yaml/dist/visit.js
var require_visit = /* @__PURE__ */ __commonJSMin(((exports) => {
	var identity = require_identity();
	var BREAK = Symbol("break visit");
	var SKIP = Symbol("skip children");
	var REMOVE = Symbol("remove node");
	/**
	* Apply a visitor to an AST node or document.
	*
	* Walks through the tree (depth-first) starting from \`node\`, calling a
	* \`visitor\` function with three arguments:
	*   - \`key\`: For sequence values and map \`Pair\`, the node's index in the
	*     collection. Within a \`Pair\`, \`'key'\` or \`'value'\`, correspondingly.
	*     \`null\` for the root node.
	*   - \`node\`: The current node.
	*   - \`path\`: The ancestry of the current node.
	*
	* The return value of the visitor may be used to control the traversal:
	*   - \`undefined\` (default): Do nothing and continue
	*   - \`visit.SKIP\`: Do not visit the children of this node, continue with next
	*     sibling
	*   - \`visit.BREAK\`: Terminate traversal completely
	*   - \`visit.REMOVE\`: Remove the current node, then continue with the next one
	*   - \`Node\`: Replace the current node, then continue by visiting it
	*   - \`number\`: While iterating the items of a sequence or map, set the index
	*     of the next step. This is useful especially if the index of the current
	*     node has changed.
	*
	* If \`visitor\` is a single function, it will be called with all values
	* encountered in the tree, including e.g. \`null\` values. Alternatively,
	* separate visitor functions may be defined for each \`Map\`, \`Pair\`, \`Seq\`,
	* \`Alias\` and \`Scalar\` node. To define the same visitor function for more than
	* one node type, use the \`Collection\` (map and seq), \`Value\` (map, seq & scalar)
	* and \`Node\` (alias, map, seq & scalar) targets. Of all these, only the most
	* specific defined one will be used for each node.
	*/
	function visit(node, visitor) {
		const visitor_ = initVisitor(visitor);
		if (identity.isDocument(node)) {
			if (visit_(null, node.contents, visitor_, Object.freeze([node])) === REMOVE) node.contents = null;
		} else visit_(null, node, visitor_, Object.freeze([]));
	}
	/** Terminate visit traversal completely */
	visit.BREAK = BREAK;
	/** Do not visit the children of the current node */
	visit.SKIP = SKIP;
	/** Remove the current node */
	visit.REMOVE = REMOVE;
	function visit_(key, node, visitor, path) {
		const ctrl = callVisitor(key, node, visitor, path);
		if (identity.isNode(ctrl) || identity.isPair(ctrl)) {
			replaceNode(key, path, ctrl);
			return visit_(key, ctrl, visitor, path);
		}
		if (typeof ctrl !== "symbol") {
			if (identity.isCollection(node)) {
				path = Object.freeze(path.concat(node));
				for (let i = 0; i < node.items.length; ++i) {
					const ci = visit_(i, node.items[i], visitor, path);
					if (typeof ci === "number") i = ci - 1;
					else if (ci === BREAK) return BREAK;
					else if (ci === REMOVE) {
						node.items.splice(i, 1);
						i -= 1;
					}
				}
			} else if (identity.isPair(node)) {
				path = Object.freeze(path.concat(node));
				const ck = visit_("key", node.key, visitor, path);
				if (ck === BREAK) return BREAK;
				else if (ck === REMOVE) node.key = null;
				const cv = visit_("value", node.value, visitor, path);
				if (cv === BREAK) return BREAK;
				else if (cv === REMOVE) node.value = null;
			}
		}
		return ctrl;
	}
	/**
	* Apply an async visitor to an AST node or document.
	*
	* Walks through the tree (depth-first) starting from \`node\`, calling a
	* \`visitor\` function with three arguments:
	*   - \`key\`: For sequence values and map \`Pair\`, the node's index in the
	*     collection. Within a \`Pair\`, \`'key'\` or \`'value'\`, correspondingly.
	*     \`null\` for the root node.
	*   - \`node\`: The current node.
	*   - \`path\`: The ancestry of the current node.
	*
	* The return value of the visitor may be used to control the traversal:
	*   - \`Promise\`: Must resolve to one of the following values
	*   - \`undefined\` (default): Do nothing and continue
	*   - \`visit.SKIP\`: Do not visit the children of this node, continue with next
	*     sibling
	*   - \`visit.BREAK\`: Terminate traversal completely
	*   - \`visit.REMOVE\`: Remove the current node, then continue with the next one
	*   - \`Node\`: Replace the current node, then continue by visiting it
	*   - \`number\`: While iterating the items of a sequence or map, set the index
	*     of the next step. This is useful especially if the index of the current
	*     node has changed.
	*
	* If \`visitor\` is a single function, it will be called with all values
	* encountered in the tree, including e.g. \`null\` values. Alternatively,
	* separate visitor functions may be defined for each \`Map\`, \`Pair\`, \`Seq\`,
	* \`Alias\` and \`Scalar\` node. To define the same visitor function for more than
	* one node type, use the \`Collection\` (map and seq), \`Value\` (map, seq & scalar)
	* and \`Node\` (alias, map, seq & scalar) targets. Of all these, only the most
	* specific defined one will be used for each node.
	*/
	async function visitAsync(node, visitor) {
		const visitor_ = initVisitor(visitor);
		if (identity.isDocument(node)) {
			if (await visitAsync_(null, node.contents, visitor_, Object.freeze([node])) === REMOVE) node.contents = null;
		} else await visitAsync_(null, node, visitor_, Object.freeze([]));
	}
	/** Terminate visit traversal completely */
	visitAsync.BREAK = BREAK;
	/** Do not visit the children of the current node */
	visitAsync.SKIP = SKIP;
	/** Remove the current node */
	visitAsync.REMOVE = REMOVE;
	async function visitAsync_(key, node, visitor, path) {
		const ctrl = await callVisitor(key, node, visitor, path);
		if (identity.isNode(ctrl) || identity.isPair(ctrl)) {
			replaceNode(key, path, ctrl);
			return visitAsync_(key, ctrl, visitor, path);
		}
		if (typeof ctrl !== "symbol") {
			if (identity.isCollection(node)) {
				path = Object.freeze(path.concat(node));
				for (let i = 0; i < node.items.length; ++i) {
					const ci = await visitAsync_(i, node.items[i], visitor, path);
					if (typeof ci === "number") i = ci - 1;
					else if (ci === BREAK) return BREAK;
					else if (ci === REMOVE) {
						node.items.splice(i, 1);
						i -= 1;
					}
				}
			} else if (identity.isPair(node)) {
				path = Object.freeze(path.concat(node));
				const ck = await visitAsync_("key", node.key, visitor, path);
				if (ck === BREAK) return BREAK;
				else if (ck === REMOVE) node.key = null;
				const cv = await visitAsync_("value", node.value, visitor, path);
				if (cv === BREAK) return BREAK;
				else if (cv === REMOVE) node.value = null;
			}
		}
		return ctrl;
	}
	function initVisitor(visitor) {
		if (typeof visitor === "object" && (visitor.Collection || visitor.Node || visitor.Value)) return Object.assign({
			Alias: visitor.Node,
			Map: visitor.Node,
			Scalar: visitor.Node,
			Seq: visitor.Node
		}, visitor.Value && {
			Map: visitor.Value,
			Scalar: visitor.Value,
			Seq: visitor.Value
		}, visitor.Collection && {
			Map: visitor.Collection,
			Seq: visitor.Collection
		}, visitor);
		return visitor;
	}
	function callVisitor(key, node, visitor, path) {
		if (typeof visitor === "function") return visitor(key, node, path);
		if (identity.isMap(node)) return visitor.Map?.(key, node, path);
		if (identity.isSeq(node)) return visitor.Seq?.(key, node, path);
		if (identity.isPair(node)) return visitor.Pair?.(key, node, path);
		if (identity.isScalar(node)) return visitor.Scalar?.(key, node, path);
		if (identity.isAlias(node)) return visitor.Alias?.(key, node, path);
	}
	function replaceNode(key, path, node) {
		const parent = path[path.length - 1];
		if (identity.isCollection(parent)) parent.items[key] = node;
		else if (identity.isPair(parent)) {
			if (key === "key") parent.key = node;
			else parent.value = node;
		} else if (identity.isDocument(parent)) parent.contents = node;
		else {
			const pt = identity.isAlias(parent) ? "alias" : "scalar";
			throw new Error(\`Cannot replace node with \${pt} parent\`);
		}
	}
	exports.visit = visit;
	exports.visitAsync = visitAsync;
}));
// node_modules/yaml/dist/doc/directives.js
var require_directives = /* @__PURE__ */ __commonJSMin(((exports) => {
	var identity = require_identity();
	var visit = require_visit();
	var escapeChars = {
		"!": "%21",
		",": "%2C",
		"[": "%5B",
		"]": "%5D",
		"{": "%7B",
		"}": "%7D"
	};
	var escapeTagName = (tn) => tn.replace(/[!,[\\]{}]/g, (ch) => escapeChars[ch]);
	var Directives = class Directives {
		constructor(yaml, tags) {
			/**
			* The directives-end/doc-start marker \`---\`. If \`null\`, a marker may still be
			* included in the document's stringified representation.
			*/
			this.docStart = null;
			/** The doc-end marker \`...\`.  */
			this.docEnd = false;
			this.yaml = Object.assign({}, Directives.defaultYaml, yaml);
			this.tags = Object.assign({}, Directives.defaultTags, tags);
		}
		clone() {
			const copy = new Directives(this.yaml, this.tags);
			copy.docStart = this.docStart;
			return copy;
		}
		/**
		* During parsing, get a Directives instance for the current document and
		* update the stream state according to the current version's spec.
		*/
		atDocument() {
			const res = new Directives(this.yaml, this.tags);
			switch (this.yaml.version) {
				case "1.1":
					this.atNextDocument = true;
					break;
				case "1.2":
					this.atNextDocument = false;
					this.yaml = {
						explicit: Directives.defaultYaml.explicit,
						version: "1.2"
					};
					this.tags = Object.assign({}, Directives.defaultTags);
			}
			return res;
		}
		/**
		* @param onError - May be called even if the action was successful
		* @returns \`true\` on success
		*/
		add(line, onError) {
			if (this.atNextDocument) {
				this.yaml = {
					explicit: Directives.defaultYaml.explicit,
					version: "1.1"
				};
				this.tags = Object.assign({}, Directives.defaultTags);
				this.atNextDocument = false;
			}
			const parts = line.trim().split(/[ \\t]+/);
			const name = parts.shift();
			switch (name) {
				case "%TAG": {
					if (parts.length !== 2) {
						onError(0, "%TAG directive should contain exactly two parts");
						if (parts.length < 2) return false;
					}
					const [handle, prefix] = parts;
					this.tags[handle] = prefix;
					return true;
				}
				case "%YAML": {
					this.yaml.explicit = true;
					if (parts.length !== 1) {
						onError(0, "%YAML directive should contain exactly one part");
						return false;
					}
					const [version] = parts;
					if (version === "1.1" || version === "1.2") {
						this.yaml.version = version;
						return true;
					} else {
						const isValid = /^\\d+\\.\\d+$/.test(version);
						onError(6, \`Unsupported YAML version \${version}\`, isValid);
						return false;
					}
				}
				default:
					onError(0, \`Unknown directive \${name}\`, true);
					return false;
			}
		}
		/**
		* Resolves a tag, matching handles to those defined in %TAG directives.
		*
		* @returns Resolved tag, which may also be the non-specific tag \`'!'\` or a
		*   \`'!local'\` tag, or \`null\` if unresolvable.
		*/
		tagName(source, onError) {
			if (source === "!") return "!";
			if (source[0] !== "!") {
				onError(\`Not a valid tag: \${source}\`);
				return null;
			}
			if (source[1] === "<") {
				const verbatim = source.slice(2, -1);
				if (verbatim === "!" || verbatim === "!!") {
					onError(\`Verbatim tags aren't resolved, so \${source} is invalid.\`);
					return null;
				}
				if (source[source.length - 1] !== ">") onError("Verbatim tags must end with a >");
				return verbatim;
			}
			const [, handle, suffix] = source.match(/^(.*!)([^!]*)$/s);
			if (!suffix) onError(\`The \${source} tag has no suffix\`);
			const prefix = this.tags[handle];
			if (prefix) try {
				return prefix + decodeURIComponent(suffix);
			} catch (error) {
				onError(String(error));
				return null;
			}
			if (handle === "!") return source;
			onError(\`Could not resolve tag: \${source}\`);
			return null;
		}
		/**
		* Given a fully resolved tag, returns its printable string form,
		* taking into account current tag prefixes and defaults.
		*/
		tagString(tag) {
			for (const [handle, prefix] of Object.entries(this.tags)) if (tag.startsWith(prefix)) return handle + escapeTagName(tag.substring(prefix.length));
			return tag[0] === "!" ? tag : \`!<\${tag}>\`;
		}
		toString(doc) {
			const lines = this.yaml.explicit ? [\`%YAML \${this.yaml.version || "1.2"}\`] : [];
			const tagEntries = Object.entries(this.tags);
			let tagNames;
			if (doc && tagEntries.length > 0 && identity.isNode(doc.contents)) {
				const tags = {};
				visit.visit(doc.contents, (_key, node) => {
					if (identity.isNode(node) && node.tag) tags[node.tag] = true;
				});
				tagNames = Object.keys(tags);
			} else tagNames = [];
			for (const [handle, prefix] of tagEntries) {
				if (handle === "!!" && prefix === "tag:yaml.org,2002:") continue;
				if (!doc || tagNames.some((tn) => tn.startsWith(prefix))) lines.push(\`%TAG \${handle} \${prefix}\`);
			}
			return lines.join("\\n");
		}
	};
	Directives.defaultYaml = {
		explicit: false,
		version: "1.2"
	};
	Directives.defaultTags = { "!!": "tag:yaml.org,2002:" };
	exports.Directives = Directives;
}));
// node_modules/yaml/dist/doc/anchors.js
var require_anchors = /* @__PURE__ */ __commonJSMin(((exports) => {
	var identity = require_identity();
	var visit = require_visit();
	/**
	* Verify that the input string is a valid anchor.
	*
	* Will throw on errors.
	*/
	function anchorIsValid(anchor) {
		if (/[\\x00-\\x19\\s,[\\]{}]/.test(anchor)) {
			const msg = \`Anchor must not contain whitespace or control characters: \${JSON.stringify(anchor)}\`;
			throw new Error(msg);
		}
		return true;
	}
	function anchorNames(root) {
		const anchors = /* @__PURE__ */ new Set();
		visit.visit(root, { Value(_key, node) {
			if (node.anchor) anchors.add(node.anchor);
		} });
		return anchors;
	}
	/** Find a new anchor name with the given \`prefix\` and a one-indexed suffix. */
	function findNewAnchor(prefix, exclude) {
		for (let i = 1;; ++i) {
			const name = \`\${prefix}\${i}\`;
			if (!exclude.has(name)) return name;
		}
	}
	function createNodeAnchors(doc, prefix) {
		const aliasObjects = [];
		const sourceObjects = /* @__PURE__ */ new Map();
		let prevAnchors = null;
		return {
			onAnchor: (source) => {
				aliasObjects.push(source);
				prevAnchors ?? (prevAnchors = anchorNames(doc));
				const anchor = findNewAnchor(prefix, prevAnchors);
				prevAnchors.add(anchor);
				return anchor;
			},
			/**
			* With circular references, the source node is only resolved after all
			* of its child nodes are. This is why anchors are set only after all of
			* the nodes have been created.
			*/
			setAnchors: () => {
				for (const source of aliasObjects) {
					const ref = sourceObjects.get(source);
					if (typeof ref === "object" && ref.anchor && (identity.isScalar(ref.node) || identity.isCollection(ref.node))) ref.node.anchor = ref.anchor;
					else {
						const error = /* @__PURE__ */ new Error("Failed to resolve repeated object (this should not happen)");
						error.source = source;
						throw error;
					}
				}
			},
			sourceObjects
		};
	}
	exports.anchorIsValid = anchorIsValid;
	exports.anchorNames = anchorNames;
	exports.createNodeAnchors = createNodeAnchors;
	exports.findNewAnchor = findNewAnchor;
}));
// node_modules/yaml/dist/doc/applyReviver.js
var require_applyReviver = /* @__PURE__ */ __commonJSMin(((exports) => {
	/**
	* Applies the JSON.parse reviver algorithm as defined in the ECMA-262 spec,
	* in section 24.5.1.1 "Runtime Semantics: InternalizeJSONProperty" of the
	* 2021 edition: https://tc39.es/ecma262/#sec-json.parse
	*
	* Includes extensions for handling Map and Set objects.
	*/
	function applyReviver(reviver, obj, key, val) {
		if (val && typeof val === "object") {
			if (Array.isArray(val)) for (let i = 0, len = val.length; i < len; ++i) {
				const v0 = val[i];
				const v1 = applyReviver(reviver, val, String(i), v0);
				if (v1 === void 0) delete val[i];
				else if (v1 !== v0) val[i] = v1;
			}
			else if (val instanceof Map) for (const k of Array.from(val.keys())) {
				const v0 = val.get(k);
				const v1 = applyReviver(reviver, val, k, v0);
				if (v1 === void 0) val.delete(k);
				else if (v1 !== v0) val.set(k, v1);
			}
			else if (val instanceof Set) for (const v0 of Array.from(val)) {
				const v1 = applyReviver(reviver, val, v0, v0);
				if (v1 === void 0) val.delete(v0);
				else if (v1 !== v0) {
					val.delete(v0);
					val.add(v1);
				}
			}
			else for (const [k, v0] of Object.entries(val)) {
				const v1 = applyReviver(reviver, val, k, v0);
				if (v1 === void 0) delete val[k];
				else if (v1 !== v0) val[k] = v1;
			}
		}
		return reviver.call(obj, key, val);
	}
	exports.applyReviver = applyReviver;
}));
// node_modules/yaml/dist/nodes/toJS.js
var require_toJS = /* @__PURE__ */ __commonJSMin(((exports) => {
	var identity = require_identity();
	/**
	* Recursively convert any node or its contents to native JavaScript
	*
	* @param value - The input value
	* @param arg - If \`value\` defines a \`toJSON()\` method, use this
	*   as its first argument
	* @param ctx - Conversion context, originally set in Document#toJS(). If
	*   \`{ keep: true }\` is not set, output should be suitable for JSON
	*   stringification.
	*/
	function toJS(value, arg, ctx) {
		if (Array.isArray(value)) return value.map((v, i) => toJS(v, String(i), ctx));
		if (value && typeof value.toJSON === "function") {
			if (!ctx || !identity.hasAnchor(value)) return value.toJSON(arg, ctx);
			const data = {
				aliasCount: 0,
				count: 1,
				res: void 0
			};
			ctx.anchors.set(value, data);
			ctx.onCreate = (res) => {
				data.res = res;
				delete ctx.onCreate;
			};
			const res = value.toJSON(arg, ctx);
			if (ctx.onCreate) ctx.onCreate(res);
			return res;
		}
		if (typeof value === "bigint" && !ctx?.keep) return Number(value);
		return value;
	}
	exports.toJS = toJS;
}));
// node_modules/yaml/dist/nodes/Node.js
var require_Node = /* @__PURE__ */ __commonJSMin(((exports) => {
	var applyReviver = require_applyReviver();
	var identity = require_identity();
	var toJS = require_toJS();
	var NodeBase = class {
		constructor(type) {
			Object.defineProperty(this, identity.NODE_TYPE, { value: type });
		}
		/** Create a copy of this node.  */
		clone() {
			const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
			if (this.range) copy.range = this.range.slice();
			return copy;
		}
		/** A plain JavaScript representation of this node. */
		toJS(doc, { mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
			if (!identity.isDocument(doc)) throw new TypeError("A document argument is required");
			const ctx = {
				anchors: /* @__PURE__ */ new Map(),
				doc,
				keep: true,
				mapAsMap: mapAsMap === true,
				mapKeyWarned: false,
				maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
			};
			const res = toJS.toJS(this, "", ctx);
			if (typeof onAnchor === "function") for (const { count, res } of ctx.anchors.values()) onAnchor(res, count);
			return typeof reviver === "function" ? applyReviver.applyReviver(reviver, { "": res }, "", res) : res;
		}
	};
	exports.NodeBase = NodeBase;
}));
// node_modules/yaml/dist/nodes/Alias.js
var require_Alias = /* @__PURE__ */ __commonJSMin(((exports) => {
	var anchors = require_anchors();
	var visit = require_visit();
	var identity = require_identity();
	var Node = require_Node();
	var toJS = require_toJS();
	var Alias = class extends Node.NodeBase {
		constructor(source) {
			super(identity.ALIAS);
			this.source = source;
			Object.defineProperty(this, "tag", { set() {
				throw new Error("Alias nodes cannot have tags");
			} });
		}
		/**
		* Resolve the value of this alias within \`doc\`, finding the last
		* instance of the \`source\` anchor before this node.
		*/
		resolve(doc, ctx) {
			if (ctx?.maxAliasCount === 0) throw new ReferenceError("Alias resolution is disabled");
			let nodes;
			if (ctx?.aliasResolveCache) nodes = ctx.aliasResolveCache;
			else {
				nodes = [];
				visit.visit(doc, { Node: (_key, node) => {
					if (identity.isAlias(node) || identity.hasAnchor(node)) nodes.push(node);
				} });
				if (ctx) ctx.aliasResolveCache = nodes;
			}
			let found = void 0;
			for (const node of nodes) {
				if (node === this) break;
				if (node.anchor === this.source) found = node;
			}
			if (found && ctx) {
				const { anchors, doc, maxAliasCount } = ctx;
				let data = anchors.get(found);
				if (!data) {
					toJS.toJS(found, null, ctx);
					data = anchors.get(found);
				}
				/* istanbul ignore if */
				if (data?.res === void 0) throw new ReferenceError("This should not happen: Alias anchor was not resolved?");
				if (maxAliasCount >= 0) {
					data.count += 1;
					if (data.aliasCount === 0) data.aliasCount = getAliasCount(doc, found, anchors);
					if (data.count * data.aliasCount > maxAliasCount) throw new ReferenceError("Excessive alias count indicates a resource exhaustion attack");
				}
			}
			return found;
		}
		toJSON(_arg, ctx) {
			if (!ctx) return { source: this.source };
			const source = this.resolve(ctx.doc, ctx);
			if (!source) {
				const msg = \`Unresolved alias (the anchor must be set before the alias): \${this.source}\`;
				throw new ReferenceError(msg);
			}
			return ctx.anchors.get(source).res;
		}
		toString(ctx, _onComment, _onChompKeep) {
			const src = \`*\${this.source}\`;
			if (ctx) {
				anchors.anchorIsValid(this.source);
				if (ctx.options.verifyAliasOrder && !ctx.anchors.has(this.source)) {
					const msg = \`Unresolved alias (the anchor must be set before the alias): \${this.source}\`;
					throw new Error(msg);
				}
				if (ctx.implicitKey) return \`\${src} \`;
			}
			return src;
		}
	};
	function getAliasCount(doc, node, anchors) {
		if (identity.isAlias(node)) {
			const source = node.resolve(doc);
			const anchor = anchors && source && anchors.get(source);
			return anchor ? anchor.count * anchor.aliasCount : 0;
		} else if (identity.isCollection(node)) {
			let count = 0;
			for (const item of node.items) {
				const c = getAliasCount(doc, item, anchors);
				if (c > count) count = c;
			}
			return count;
		} else if (identity.isPair(node)) {
			const kc = getAliasCount(doc, node.key, anchors);
			const vc = getAliasCount(doc, node.value, anchors);
			return Math.max(kc, vc);
		}
		return 1;
	}
	exports.Alias = Alias;
}));
// node_modules/yaml/dist/nodes/Scalar.js
var require_Scalar = /* @__PURE__ */ __commonJSMin(((exports) => {
	var identity = require_identity();
	var Node = require_Node();
	var toJS = require_toJS();
	var isScalarValue = (value) => !value || typeof value !== "function" && typeof value !== "object";
	var Scalar = class extends Node.NodeBase {
		constructor(value) {
			super(identity.SCALAR);
			this.value = value;
		}
		toJSON(arg, ctx) {
			return ctx?.keep ? this.value : toJS.toJS(this.value, arg, ctx);
		}
		toString() {
			return String(this.value);
		}
	};
	Scalar.BLOCK_FOLDED = "BLOCK_FOLDED";
	Scalar.BLOCK_LITERAL = "BLOCK_LITERAL";
	Scalar.PLAIN = "PLAIN";
	Scalar.QUOTE_DOUBLE = "QUOTE_DOUBLE";
	Scalar.QUOTE_SINGLE = "QUOTE_SINGLE";
	exports.Scalar = Scalar;
	exports.isScalarValue = isScalarValue;
}));
// node_modules/yaml/dist/doc/createNode.js
var require_createNode = /* @__PURE__ */ __commonJSMin(((exports) => {
	var Alias = require_Alias();
	var identity = require_identity();
	var Scalar = require_Scalar();
	var defaultTagPrefix = "tag:yaml.org,2002:";
	function findTagObject(value, tagName, tags) {
		if (tagName) {
			const match = tags.filter((t) => t.tag === tagName);
			const tagObj = match.find((t) => !t.format) ?? match[0];
			if (!tagObj) throw new Error(\`Tag \${tagName} not found\`);
			return tagObj;
		}
		return tags.find((t) => t.identify?.(value) && !t.format);
	}
	function createNode(value, tagName, ctx) {
		if (identity.isDocument(value)) value = value.contents;
		if (identity.isNode(value)) return value;
		if (identity.isPair(value)) {
			const map = ctx.schema[identity.MAP].createNode?.(ctx.schema, null, ctx);
			map.items.push(value);
			return map;
		}
		if (value instanceof String || value instanceof Number || value instanceof Boolean || typeof BigInt !== "undefined" && value instanceof BigInt) value = value.valueOf();
		const { aliasDuplicateObjects, onAnchor, onTagObj, schema, sourceObjects } = ctx;
		let ref = void 0;
		if (aliasDuplicateObjects && value && typeof value === "object") {
			ref = sourceObjects.get(value);
			if (ref) {
				ref.anchor ?? (ref.anchor = onAnchor(value));
				return new Alias.Alias(ref.anchor);
			} else {
				ref = {
					anchor: null,
					node: null
				};
				sourceObjects.set(value, ref);
			}
		}
		if (tagName?.startsWith("!!")) tagName = defaultTagPrefix + tagName.slice(2);
		let tagObj = findTagObject(value, tagName, schema.tags);
		if (!tagObj) {
			if (value && typeof value.toJSON === "function") value = value.toJSON();
			if (!value || typeof value !== "object") {
				const node = new Scalar.Scalar(value);
				if (ref) ref.node = node;
				return node;
			}
			tagObj = value instanceof Map ? schema[identity.MAP] : Symbol.iterator in Object(value) ? schema[identity.SEQ] : schema[identity.MAP];
		}
		if (onTagObj) {
			onTagObj(tagObj);
			delete ctx.onTagObj;
		}
		const node = tagObj?.createNode ? tagObj.createNode(ctx.schema, value, ctx) : typeof tagObj?.nodeClass?.from === "function" ? tagObj.nodeClass.from(ctx.schema, value, ctx) : new Scalar.Scalar(value);
		if (tagName) node.tag = tagName;
		else if (!tagObj.default) node.tag = tagObj.tag;
		if (ref) ref.node = node;
		return node;
	}
	exports.createNode = createNode;
}));
// node_modules/yaml/dist/nodes/Collection.js
var require_Collection = /* @__PURE__ */ __commonJSMin(((exports) => {
	var createNode = require_createNode();
	var identity = require_identity();
	var Node = require_Node();
	function collectionFromPath(schema, path, value) {
		let v = value;
		for (let i = path.length - 1; i >= 0; --i) {
			const k = path[i];
			if (typeof k === "number" && Number.isInteger(k) && k >= 0) {
				const a = [];
				a[k] = v;
				v = a;
			} else v = /* @__PURE__ */ new Map([[k, v]]);
		}
		return createNode.createNode(v, void 0, {
			aliasDuplicateObjects: false,
			keepUndefined: false,
			onAnchor: () => {
				throw new Error("This should not happen, please report a bug.");
			},
			schema,
			sourceObjects: /* @__PURE__ */ new Map()
		});
	}
	var isEmptyPath = (path) => path == null || typeof path === "object" && !!path[Symbol.iterator]().next().done;
	var Collection = class extends Node.NodeBase {
		constructor(type, schema) {
			super(type);
			Object.defineProperty(this, "schema", {
				value: schema,
				configurable: true,
				enumerable: false,
				writable: true
			});
		}
		/**
		* Create a copy of this collection.
		*
		* @param schema - If defined, overwrites the original's schema
		*/
		clone(schema) {
			const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
			if (schema) copy.schema = schema;
			copy.items = copy.items.map((it) => identity.isNode(it) || identity.isPair(it) ? it.clone(schema) : it);
			if (this.range) copy.range = this.range.slice();
			return copy;
		}
		/**
		* Adds a value to the collection. For \`!!map\` and \`!!omap\` the value must
		* be a Pair instance or a \`{ key, value }\` object, which may not have a key
		* that already exists in the map.
		*/
		addIn(path, value) {
			if (isEmptyPath(path)) this.add(value);
			else {
				const [key, ...rest] = path;
				const node = this.get(key, true);
				if (identity.isCollection(node)) node.addIn(rest, value);
				else if (node === void 0 && this.schema) this.set(key, collectionFromPath(this.schema, rest, value));
				else throw new Error(\`Expected YAML collection at \${key}. Remaining path: \${rest}\`);
			}
		}
		/**
		* Removes a value from the collection.
		* @returns \`true\` if the item was found and removed.
		*/
		deleteIn(path) {
			const [key, ...rest] = path;
			if (rest.length === 0) return this.delete(key);
			const node = this.get(key, true);
			if (identity.isCollection(node)) return node.deleteIn(rest);
			else throw new Error(\`Expected YAML collection at \${key}. Remaining path: \${rest}\`);
		}
		/**
		* Returns item at \`key\`, or \`undefined\` if not found. By default unwraps
		* scalar values from their surrounding node; to disable set \`keepScalar\` to
		* \`true\` (collections are always returned intact).
		*/
		getIn(path, keepScalar) {
			const [key, ...rest] = path;
			const node = this.get(key, true);
			if (rest.length === 0) return !keepScalar && identity.isScalar(node) ? node.value : node;
			else return identity.isCollection(node) ? node.getIn(rest, keepScalar) : void 0;
		}
		hasAllNullValues(allowScalar) {
			return this.items.every((node) => {
				if (!identity.isPair(node)) return false;
				const n = node.value;
				return n == null || allowScalar && identity.isScalar(n) && n.value == null && !n.commentBefore && !n.comment && !n.tag;
			});
		}
		/**
		* Checks if the collection includes a value with the key \`key\`.
		*/
		hasIn(path) {
			const [key, ...rest] = path;
			if (rest.length === 0) return this.has(key);
			const node = this.get(key, true);
			return identity.isCollection(node) ? node.hasIn(rest) : false;
		}
		/**
		* Sets a value in this collection. For \`!!set\`, \`value\` needs to be a
		* boolean to add/remove the item from the set.
		*/
		setIn(path, value) {
			const [key, ...rest] = path;
			if (rest.length === 0) this.set(key, value);
			else {
				const node = this.get(key, true);
				if (identity.isCollection(node)) node.setIn(rest, value);
				else if (node === void 0 && this.schema) this.set(key, collectionFromPath(this.schema, rest, value));
				else throw new Error(\`Expected YAML collection at \${key}. Remaining path: \${rest}\`);
			}
		}
	};
	exports.Collection = Collection;
	exports.collectionFromPath = collectionFromPath;
	exports.isEmptyPath = isEmptyPath;
}));
// node_modules/yaml/dist/stringify/stringifyComment.js
var require_stringifyComment = /* @__PURE__ */ __commonJSMin(((exports) => {
	/**
	* Stringifies a comment.
	*
	* Empty comment lines are left empty,
	* lines consisting of a single space are replaced by \`#\`,
	* and all other lines are prefixed with a \`#\`.
	*/
	var stringifyComment = (str) => str.replace(/^(?!$)(?: $)?/gm, "#");
	function indentComment(comment, indent) {
		if (/^\\n+$/.test(comment)) return comment.substring(1);
		return indent ? comment.replace(/^(?! *$)/gm, indent) : comment;
	}
	var lineComment = (str, indent, comment) => str.endsWith("\\n") ? indentComment(comment, indent) : comment.includes("\\n") ? "\\n" + indentComment(comment, indent) : (str.endsWith(" ") ? "" : " ") + comment;
	exports.indentComment = indentComment;
	exports.lineComment = lineComment;
	exports.stringifyComment = stringifyComment;
}));
// node_modules/yaml/dist/stringify/foldFlowLines.js
var require_foldFlowLines = /* @__PURE__ */ __commonJSMin(((exports) => {
	var FOLD_FLOW = "flow";
	var FOLD_BLOCK = "block";
	var FOLD_QUOTED = "quoted";
	/**
	* Tries to keep input at up to \`lineWidth\` characters, splitting only on spaces
	* not followed by newlines or spaces unless \`mode\` is \`'quoted'\`. Lines are
	* terminated with \`\\n\` and started with \`indent\`.
	*/
	function foldFlowLines(text, indent, mode = "flow", { indentAtStart, lineWidth = 80, minContentWidth = 20, onFold, onOverflow } = {}) {
		if (!lineWidth || lineWidth < 0) return text;
		if (lineWidth < minContentWidth) minContentWidth = 0;
		const endStep = Math.max(1 + minContentWidth, 1 + lineWidth - indent.length);
		if (text.length <= endStep) return text;
		const folds = [];
		const escapedFolds = {};
		let end = lineWidth - indent.length;
		if (typeof indentAtStart === "number") {
			if (indentAtStart > lineWidth - Math.max(2, minContentWidth)) folds.push(0);
			else end = lineWidth - indentAtStart;
		}
		let split = void 0;
		let prev = void 0;
		let overflow = false;
		let i = -1;
		let escStart = -1;
		let escEnd = -1;
		if (mode === FOLD_BLOCK) {
			i = consumeMoreIndentedLines(text, i, indent.length);
			if (i !== -1) end = i + endStep;
		}
		for (let ch; ch = text[i += 1];) {
			if (mode === FOLD_QUOTED && ch === "\\\\") {
				escStart = i;
				switch (text[i + 1]) {
					case "x":
						i += 3;
						break;
					case "u":
						i += 5;
						break;
					case "U":
						i += 9;
						break;
					default: i += 1;
				}
				escEnd = i;
			}
			if (ch === "\\n") {
				if (mode === FOLD_BLOCK) i = consumeMoreIndentedLines(text, i, indent.length);
				end = i + indent.length + endStep;
				split = void 0;
			} else {
				if (ch === " " && prev && prev !== " " && prev !== "\\n" && prev !== "	") {
					const next = text[i + 1];
					if (next && next !== " " && next !== "\\n" && next !== "	") split = i;
				}
				if (i >= end) {
					if (split) {
						folds.push(split);
						end = split + endStep;
						split = void 0;
					} else if (mode === FOLD_QUOTED) {
						while (prev === " " || prev === "	") {
							prev = ch;
							ch = text[i += 1];
							overflow = true;
						}
						const j = i > escEnd + 1 ? i - 2 : escStart - 1;
						if (escapedFolds[j]) return text;
						folds.push(j);
						escapedFolds[j] = true;
						end = j + endStep;
						split = void 0;
					} else overflow = true;
				}
			}
			prev = ch;
		}
		if (overflow && onOverflow) onOverflow();
		if (folds.length === 0) return text;
		if (onFold) onFold();
		let res = text.slice(0, folds[0]);
		for (let i = 0; i < folds.length; ++i) {
			const fold = folds[i];
			const end = folds[i + 1] || text.length;
			if (fold === 0) res = \`\\n\${indent}\${text.slice(0, end)}\`;
			else {
				if (mode === FOLD_QUOTED && escapedFolds[fold]) res += \`\${text[fold]}\\\\\`;
				res += \`\\n\${indent}\${text.slice(fold + 1, end)}\`;
			}
		}
		return res;
	}
	/**
	* Presumes \`i + 1\` is at the start of a line
	* @returns index of last newline in more-indented block
	*/
	function consumeMoreIndentedLines(text, i, indent) {
		let end = i;
		let start = i + 1;
		let ch = text[start];
		while (ch === " " || ch === "	") if (i < start + indent) ch = text[++i];
		else {
			do
				ch = text[++i];
			while (ch && ch !== "\\n");
			end = i;
			start = i + 1;
			ch = text[start];
		}
		return end;
	}
	exports.FOLD_BLOCK = FOLD_BLOCK;
	exports.FOLD_FLOW = FOLD_FLOW;
	exports.FOLD_QUOTED = FOLD_QUOTED;
	exports.foldFlowLines = foldFlowLines;
}));
// node_modules/yaml/dist/stringify/stringifyString.js
var require_stringifyString = /* @__PURE__ */ __commonJSMin(((exports) => {
	var Scalar = require_Scalar();
	var foldFlowLines = require_foldFlowLines();
	var getFoldOptions = (ctx, isBlock) => ({
		indentAtStart: isBlock ? ctx.indent.length : ctx.indentAtStart,
		lineWidth: ctx.options.lineWidth,
		minContentWidth: ctx.options.minContentWidth
	});
	var containsDocumentMarker = (str) => /^(%|---|\\.\\.\\.)/m.test(str);
	function lineLengthOverLimit(str, lineWidth, indentLength) {
		if (!lineWidth || lineWidth < 0) return false;
		const limit = lineWidth - indentLength;
		const strLen = str.length;
		if (strLen <= limit) return false;
		for (let i = 0, start = 0; i < strLen; ++i) if (str[i] === "\\n") {
			if (i - start > limit) return true;
			start = i + 1;
			if (strLen - start <= limit) return false;
		}
		return true;
	}
	function doubleQuotedString(value, ctx) {
		const json = JSON.stringify(value);
		if (ctx.options.doubleQuotedAsJSON) return json;
		const { implicitKey } = ctx;
		const minMultiLineLength = ctx.options.doubleQuotedMinMultiLineLength;
		const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
		let str = "";
		let start = 0;
		for (let i = 0, ch = json[i]; ch; ch = json[++i]) {
			if (ch === " " && json[i + 1] === "\\\\" && json[i + 2] === "n") {
				str += json.slice(start, i) + "\\\\ ";
				i += 1;
				start = i;
				ch = "\\\\";
			}
			if (ch === "\\\\") switch (json[i + 1]) {
				case "u":
					{
						str += json.slice(start, i);
						const code = json.substr(i + 2, 4);
						switch (code) {
							case "0000":
								str += "\\\\0";
								break;
							case "0007":
								str += "\\\\a";
								break;
							case "000b":
								str += "\\\\v";
								break;
							case "001b":
								str += "\\\\e";
								break;
							case "0085":
								str += "\\\\N";
								break;
							case "00a0":
								str += "\\\\_";
								break;
							case "2028":
								str += "\\\\L";
								break;
							case "2029":
								str += "\\\\P";
								break;
							default: if (code.substr(0, 2) === "00") str += "\\\\x" + code.substr(2);
							else str += json.substr(i, 6);
						}
						i += 5;
						start = i + 1;
					}
					break;
				case "n":
					if (implicitKey || json[i + 2] === "\\"" || json.length < minMultiLineLength) i += 1;
					else {
						str += json.slice(start, i) + "\\n\\n";
						while (json[i + 2] === "\\\\" && json[i + 3] === "n" && json[i + 4] !== "\\"") {
							str += "\\n";
							i += 2;
						}
						str += indent;
						if (json[i + 2] === " ") str += "\\\\";
						i += 1;
						start = i + 1;
					}
					break;
				default: i += 1;
			}
		}
		str = start ? str + json.slice(start) : json;
		return implicitKey ? str : foldFlowLines.foldFlowLines(str, indent, foldFlowLines.FOLD_QUOTED, getFoldOptions(ctx, false));
	}
	function singleQuotedString(value, ctx) {
		if (ctx.options.singleQuote === false || ctx.implicitKey && value.includes("\\n") || /[ \\t]\\n|\\n[ \\t]/.test(value)) return doubleQuotedString(value, ctx);
		const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
		const res = "'" + value.replace(/'/g, "''").replace(/\\n+/g, \`$&\\n\${indent}\`) + "'";
		return ctx.implicitKey ? res : foldFlowLines.foldFlowLines(res, indent, foldFlowLines.FOLD_FLOW, getFoldOptions(ctx, false));
	}
	function quotedString(value, ctx) {
		const { singleQuote } = ctx.options;
		let qs;
		if (singleQuote === false) qs = doubleQuotedString;
		else {
			const hasDouble = value.includes("\\"");
			const hasSingle = value.includes("'");
			if (hasDouble && !hasSingle) qs = singleQuotedString;
			else if (hasSingle && !hasDouble) qs = doubleQuotedString;
			else qs = singleQuote ? singleQuotedString : doubleQuotedString;
		}
		return qs(value, ctx);
	}
	var blockEndNewlines;
	try {
		blockEndNewlines = /* @__PURE__ */ new RegExp("(^|(?<!\\n))\\n+(?!\\n|$)", "g");
	} catch {
		blockEndNewlines = /\\n+(?!\\n|$)/g;
	}
	function blockString({ comment, type, value }, ctx, onComment, onChompKeep) {
		const { blockQuote, commentString, lineWidth } = ctx.options;
		if (!blockQuote || /\\n[\\t ]+$/.test(value)) return quotedString(value, ctx);
		const indent = ctx.indent || (ctx.forceBlockIndent || containsDocumentMarker(value) ? "  " : "");
		const literal = blockQuote === "literal" ? true : blockQuote === "folded" || type === Scalar.Scalar.BLOCK_FOLDED ? false : type === Scalar.Scalar.BLOCK_LITERAL ? true : !lineLengthOverLimit(value, lineWidth, indent.length);
		if (!value) return literal ? "|\\n" : ">\\n";
		let chomp;
		let endStart;
		for (endStart = value.length; endStart > 0; --endStart) {
			const ch = value[endStart - 1];
			if (ch !== "\\n" && ch !== "	" && ch !== " ") break;
		}
		let end = value.substring(endStart);
		const endNlPos = end.indexOf("\\n");
		if (endNlPos === -1) chomp = "-";
		else if (value === end || endNlPos !== end.length - 1) {
			chomp = "+";
			if (onChompKeep) onChompKeep();
		} else chomp = "";
		if (end) {
			value = value.slice(0, -end.length);
			if (end[end.length - 1] === "\\n") end = end.slice(0, -1);
			end = end.replace(blockEndNewlines, \`$&\${indent}\`);
		}
		let startWithSpace = false;
		let startEnd;
		let startNlPos = -1;
		for (startEnd = 0; startEnd < value.length; ++startEnd) {
			const ch = value[startEnd];
			if (ch === " ") startWithSpace = true;
			else if (ch === "\\n") startNlPos = startEnd;
			else break;
		}
		let start = value.substring(0, startNlPos < startEnd ? startNlPos + 1 : startEnd);
		if (start) {
			value = value.substring(start.length);
			start = start.replace(/\\n+/g, \`$&\${indent}\`);
		}
		let header = (startWithSpace ? indent ? "2" : "1" : "") + chomp;
		if (comment) {
			header += " " + commentString(comment.replace(/ ?[\\r\\n]+/g, " "));
			if (onComment) onComment();
		}
		if (!literal) {
			const foldedValue = value.replace(/\\n+/g, "\\n$&").replace(/(?:^|\\n)([\\t ].*)(?:([\\n\\t ]*)\\n(?![\\n\\t ]))?/g, "$1$2").replace(/\\n+/g, \`$&\${indent}\`);
			let literalFallback = false;
			const foldOptions = getFoldOptions(ctx, true);
			if (blockQuote !== "folded" && type !== Scalar.Scalar.BLOCK_FOLDED) foldOptions.onOverflow = () => {
				literalFallback = true;
			};
			const body = foldFlowLines.foldFlowLines(\`\${start}\${foldedValue}\${end}\`, indent, foldFlowLines.FOLD_BLOCK, foldOptions);
			if (!literalFallback) return \`>\${header}\\n\${indent}\${body}\`;
		}
		value = value.replace(/\\n+/g, \`$&\${indent}\`);
		return \`|\${header}\\n\${indent}\${start}\${value}\${end}\`;
	}
	function plainString(item, ctx, onComment, onChompKeep) {
		const { type, value } = item;
		const { actualString, implicitKey, indent, indentStep, inFlow } = ctx;
		if (implicitKey && value.includes("\\n") || inFlow && /[[\\]{},]/.test(value)) return quotedString(value, ctx);
		if (/^[\\n\\t ,[\\]{}#&*!|>'"%@\`]|^[?-]$|^[?-][ \\t]|[\\n:][ \\t]|[ \\t]\\n|[\\n\\t ]#|[\\n\\t :]$/.test(value)) return implicitKey || inFlow || !value.includes("\\n") ? quotedString(value, ctx) : blockString(item, ctx, onComment, onChompKeep);
		if (!implicitKey && !inFlow && type !== Scalar.Scalar.PLAIN && value.includes("\\n")) return blockString(item, ctx, onComment, onChompKeep);
		if (containsDocumentMarker(value)) {
			if (indent === "") {
				ctx.forceBlockIndent = true;
				return blockString(item, ctx, onComment, onChompKeep);
			} else if (implicitKey && indent === indentStep) return quotedString(value, ctx);
		}
		const str = value.replace(/\\n+/g, \`$&\\n\${indent}\`);
		if (actualString) {
			const test = (tag) => tag.default && tag.tag !== "tag:yaml.org,2002:str" && tag.test?.test(str);
			const { compat, tags } = ctx.doc.schema;
			if (tags.some(test) || compat?.some(test)) return quotedString(value, ctx);
		}
		return implicitKey ? str : foldFlowLines.foldFlowLines(str, indent, foldFlowLines.FOLD_FLOW, getFoldOptions(ctx, false));
	}
	function stringifyString(item, ctx, onComment, onChompKeep) {
		const { implicitKey, inFlow } = ctx;
		const ss = typeof item.value === "string" ? item : Object.assign({}, item, { value: String(item.value) });
		let { type } = item;
		if (type !== Scalar.Scalar.QUOTE_DOUBLE) {
			if (/[\\x00-\\x08\\x0b-\\x1f\\x7f-\\x9f\\u{D800}-\\u{DFFF}]/u.test(ss.value)) type = Scalar.Scalar.QUOTE_DOUBLE;
		}
		const _stringify = (_type) => {
			switch (_type) {
				case Scalar.Scalar.BLOCK_FOLDED:
				case Scalar.Scalar.BLOCK_LITERAL: return implicitKey || inFlow ? quotedString(ss.value, ctx) : blockString(ss, ctx, onComment, onChompKeep);
				case Scalar.Scalar.QUOTE_DOUBLE: return doubleQuotedString(ss.value, ctx);
				case Scalar.Scalar.QUOTE_SINGLE: return singleQuotedString(ss.value, ctx);
				case Scalar.Scalar.PLAIN: return plainString(ss, ctx, onComment, onChompKeep);
				default: return null;
			}
		};
		let res = _stringify(type);
		if (res === null) {
			const { defaultKeyType, defaultStringType } = ctx.options;
			const t = implicitKey && defaultKeyType || defaultStringType;
			res = _stringify(t);
			if (res === null) throw new Error(\`Unsupported default string type \${t}\`);
		}
		return res;
	}
	exports.stringifyString = stringifyString;
}));
// node_modules/yaml/dist/stringify/stringify.js
var require_stringify = /* @__PURE__ */ __commonJSMin(((exports) => {
	var anchors = require_anchors();
	var identity = require_identity();
	var stringifyComment = require_stringifyComment();
	var stringifyString = require_stringifyString();
	function createStringifyContext(doc, options) {
		const opt = Object.assign({
			blockQuote: true,
			commentString: stringifyComment.stringifyComment,
			defaultKeyType: null,
			defaultStringType: "PLAIN",
			directives: null,
			doubleQuotedAsJSON: false,
			doubleQuotedMinMultiLineLength: 40,
			falseStr: "false",
			flowCollectionPadding: true,
			indentSeq: true,
			lineWidth: 80,
			minContentWidth: 20,
			nullStr: "null",
			simpleKeys: false,
			singleQuote: null,
			trailingComma: false,
			trueStr: "true",
			verifyAliasOrder: true
		}, doc.schema.toStringOptions, options);
		let inFlow;
		switch (opt.collectionStyle) {
			case "block":
				inFlow = false;
				break;
			case "flow":
				inFlow = true;
				break;
			default: inFlow = null;
		}
		return {
			anchors: /* @__PURE__ */ new Set(),
			doc,
			flowCollectionPadding: opt.flowCollectionPadding ? " " : "",
			indent: "",
			indentStep: typeof opt.indent === "number" ? " ".repeat(opt.indent) : "  ",
			inFlow,
			options: opt
		};
	}
	function getTagObject(tags, item) {
		if (item.tag) {
			const match = tags.filter((t) => t.tag === item.tag);
			if (match.length > 0) return match.find((t) => t.format === item.format) ?? match[0];
		}
		let tagObj = void 0;
		let obj;
		if (identity.isScalar(item)) {
			obj = item.value;
			let match = tags.filter((t) => t.identify?.(obj));
			if (match.length > 1) {
				const testMatch = match.filter((t) => t.test);
				if (testMatch.length > 0) match = testMatch;
			}
			tagObj = match.find((t) => t.format === item.format) ?? match.find((t) => !t.format);
		} else {
			obj = item;
			tagObj = tags.find((t) => t.nodeClass && obj instanceof t.nodeClass);
		}
		if (!tagObj) {
			const name = obj?.constructor?.name ?? (obj === null ? "null" : typeof obj);
			throw new Error(\`Tag not resolved for \${name} value\`);
		}
		return tagObj;
	}
	function stringifyProps(node, tagObj, { anchors: anchors$1, doc }) {
		if (!doc.directives) return "";
		const props = [];
		const anchor = (identity.isScalar(node) || identity.isCollection(node)) && node.anchor;
		if (anchor && anchors.anchorIsValid(anchor)) {
			anchors$1.add(anchor);
			props.push(\`&\${anchor}\`);
		}
		const tag = node.tag ?? (tagObj.default ? null : tagObj.tag);
		if (tag) props.push(doc.directives.tagString(tag));
		return props.join(" ");
	}
	function stringify(item, ctx, onComment, onChompKeep) {
		if (identity.isPair(item)) return item.toString(ctx, onComment, onChompKeep);
		if (identity.isAlias(item)) {
			if (ctx.doc.directives) return item.toString(ctx);
			if (ctx.resolvedAliases?.has(item)) throw new TypeError(\`Cannot stringify circular structure without alias nodes\`);
			else {
				if (ctx.resolvedAliases) ctx.resolvedAliases.add(item);
				else ctx.resolvedAliases = /* @__PURE__ */ new Set([item]);
				item = item.resolve(ctx.doc);
			}
		}
		let tagObj = void 0;
		const node = identity.isNode(item) ? item : ctx.doc.createNode(item, { onTagObj: (o) => tagObj = o });
		tagObj ?? (tagObj = getTagObject(ctx.doc.schema.tags, node));
		const props = stringifyProps(node, tagObj, ctx);
		if (props.length > 0) ctx.indentAtStart = (ctx.indentAtStart ?? 0) + props.length + 1;
		const str = typeof tagObj.stringify === "function" ? tagObj.stringify(node, ctx, onComment, onChompKeep) : identity.isScalar(node) ? stringifyString.stringifyString(node, ctx, onComment, onChompKeep) : node.toString(ctx, onComment, onChompKeep);
		if (!props) return str;
		return identity.isScalar(node) || str[0] === "{" || str[0] === "[" ? \`\${props} \${str}\` : \`\${props}\\n\${ctx.indent}\${str}\`;
	}
	exports.createStringifyContext = createStringifyContext;
	exports.stringify = stringify;
}));
// node_modules/yaml/dist/stringify/stringifyPair.js
var require_stringifyPair = /* @__PURE__ */ __commonJSMin(((exports) => {
	var identity = require_identity();
	var Scalar = require_Scalar();
	var stringify = require_stringify();
	var stringifyComment = require_stringifyComment();
	function stringifyPair({ key, value }, ctx, onComment, onChompKeep) {
		const { allNullValues, doc, indent, indentStep, options: { commentString, indentSeq, simpleKeys } } = ctx;
		let keyComment = identity.isNode(key) && key.comment || null;
		if (simpleKeys) {
			if (keyComment) throw new Error("With simple keys, key nodes cannot have comments");
			if (identity.isCollection(key) || !identity.isNode(key) && typeof key === "object") throw new Error("With simple keys, collection cannot be used as a key value");
		}
		let explicitKey = !simpleKeys && (!key || keyComment && value == null && !ctx.inFlow || identity.isCollection(key) || (identity.isScalar(key) ? key.type === Scalar.Scalar.BLOCK_FOLDED || key.type === Scalar.Scalar.BLOCK_LITERAL : typeof key === "object"));
		ctx = Object.assign({}, ctx, {
			allNullValues: false,
			implicitKey: !explicitKey && (simpleKeys || !allNullValues),
			indent: indent + indentStep
		});
		let keyCommentDone = false;
		let chompKeep = false;
		let str = stringify.stringify(key, ctx, () => keyCommentDone = true, () => chompKeep = true);
		if (!explicitKey && !ctx.inFlow && str.length > 1024) {
			if (simpleKeys) throw new Error("With simple keys, single line scalar must not span more than 1024 characters");
			explicitKey = true;
		}
		if (ctx.inFlow) {
			if (allNullValues || value == null) {
				if (keyCommentDone && onComment) onComment();
				return str === "" ? "?" : explicitKey ? \`? \${str}\` : str;
			}
		} else if (allNullValues && !simpleKeys || value == null && explicitKey) {
			str = \`? \${str}\`;
			if (keyComment && !keyCommentDone) str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
			else if (chompKeep && onChompKeep) onChompKeep();
			return str;
		}
		if (keyCommentDone) keyComment = null;
		if (explicitKey) {
			if (keyComment) str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
			str = \`? \${str}\\n\${indent}:\`;
		} else {
			str = \`\${str}:\`;
			if (keyComment) str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
		}
		let vsb, vcb, valueComment;
		if (identity.isNode(value)) {
			vsb = !!value.spaceBefore;
			vcb = value.commentBefore;
			valueComment = value.comment;
		} else {
			vsb = false;
			vcb = null;
			valueComment = null;
			if (value && typeof value === "object") value = doc.createNode(value);
		}
		ctx.implicitKey = false;
		if (!explicitKey && !keyComment && identity.isScalar(value)) ctx.indentAtStart = str.length + 1;
		chompKeep = false;
		if (!indentSeq && indentStep.length >= 2 && !ctx.inFlow && !explicitKey && identity.isSeq(value) && !value.flow && !value.tag && !value.anchor) ctx.indent = ctx.indent.substring(2);
		let valueCommentDone = false;
		const valueStr = stringify.stringify(value, ctx, () => valueCommentDone = true, () => chompKeep = true);
		let ws = " ";
		if (keyComment || vsb || vcb) {
			ws = vsb ? "\\n" : "";
			if (vcb) {
				const cs = commentString(vcb);
				ws += \`\\n\${stringifyComment.indentComment(cs, ctx.indent)}\`;
			}
			if (valueStr === "" && !ctx.inFlow) {
				if (ws === "\\n" && valueComment) ws = "\\n\\n";
			} else ws += \`\\n\${ctx.indent}\`;
		} else if (!explicitKey && identity.isCollection(value)) {
			const vs0 = valueStr[0];
			const nl0 = valueStr.indexOf("\\n");
			const hasNewline = nl0 !== -1;
			const flow = ctx.inFlow ?? value.flow ?? value.items.length === 0;
			if (hasNewline || !flow) {
				let hasPropsLine = false;
				if (hasNewline && (vs0 === "&" || vs0 === "!")) {
					let sp0 = valueStr.indexOf(" ");
					if (vs0 === "&" && sp0 !== -1 && sp0 < nl0 && valueStr[sp0 + 1] === "!") sp0 = valueStr.indexOf(" ", sp0 + 1);
					if (sp0 === -1 || nl0 < sp0) hasPropsLine = true;
				}
				if (!hasPropsLine) ws = \`\\n\${ctx.indent}\`;
			}
		} else if (valueStr === "" || valueStr[0] === "\\n") ws = "";
		str += ws + valueStr;
		if (ctx.inFlow) {
			if (valueCommentDone && onComment) onComment();
		} else if (valueComment && !valueCommentDone) str += stringifyComment.lineComment(str, ctx.indent, commentString(valueComment));
		else if (chompKeep && onChompKeep) onChompKeep();
		return str;
	}
	exports.stringifyPair = stringifyPair;
}));
// node_modules/yaml/dist/log.js
var require_log = /* @__PURE__ */ __commonJSMin(((exports) => {
	var node_process = __require("process");
	function debug(logLevel, ...messages) {
		if (logLevel === "debug") console.log(...messages);
	}
	function warn(logLevel, warning) {
		if (logLevel === "debug" || logLevel === "warn") {
			if (typeof node_process.emitWarning === "function") node_process.emitWarning(warning);
			else console.warn(warning);
		}
	}
	exports.debug = debug;
	exports.warn = warn;
}));
// node_modules/yaml/dist/schema/yaml-1.1/merge.js
var require_merge = /* @__PURE__ */ __commonJSMin(((exports) => {
	var identity = require_identity();
	var Scalar = require_Scalar();
	var MERGE_KEY = "<<";
	var merge = {
		identify: (value) => value === MERGE_KEY || typeof value === "symbol" && value.description === MERGE_KEY,
		default: "key",
		tag: "tag:yaml.org,2002:merge",
		test: /^<<$/,
		resolve: () => Object.assign(new Scalar.Scalar(Symbol(MERGE_KEY)), { addToJSMap: addMergeToJSMap }),
		stringify: () => MERGE_KEY
	};
	var isMergeKey = (ctx, key) => (merge.identify(key) || identity.isScalar(key) && (!key.type || key.type === Scalar.Scalar.PLAIN) && merge.identify(key.value)) && ctx?.doc.schema.tags.some((tag) => tag.tag === merge.tag && tag.default);
	function addMergeToJSMap(ctx, map, value) {
		const source = resolveAliasValue(ctx, value);
		if (identity.isSeq(source)) for (const it of source.items) mergeValue(ctx, map, it);
		else if (Array.isArray(source)) for (const it of source) mergeValue(ctx, map, it);
		else mergeValue(ctx, map, source);
	}
	function mergeValue(ctx, map, value) {
		const source = resolveAliasValue(ctx, value);
		if (!identity.isMap(source)) throw new Error("Merge sources must be maps or map aliases");
		const srcMap = source.toJSON(null, ctx, Map);
		for (const [key, value] of srcMap) if (map instanceof Map) {
			if (!map.has(key)) map.set(key, value);
		} else if (map instanceof Set) map.add(key);
		else if (!Object.prototype.hasOwnProperty.call(map, key)) Object.defineProperty(map, key, {
			value,
			writable: true,
			enumerable: true,
			configurable: true
		});
		return map;
	}
	function resolveAliasValue(ctx, value) {
		return ctx && identity.isAlias(value) ? value.resolve(ctx.doc, ctx) : value;
	}
	exports.addMergeToJSMap = addMergeToJSMap;
	exports.isMergeKey = isMergeKey;
	exports.merge = merge;
}));
// node_modules/yaml/dist/nodes/addPairToJSMap.js
var require_addPairToJSMap = /* @__PURE__ */ __commonJSMin(((exports) => {
	var log = require_log();
	var merge = require_merge();
	var stringify = require_stringify();
	var identity = require_identity();
	var toJS = require_toJS();
	function addPairToJSMap(ctx, map, { key, value }) {
		if (identity.isNode(key) && key.addToJSMap) key.addToJSMap(ctx, map, value);
		else if (merge.isMergeKey(ctx, key)) merge.addMergeToJSMap(ctx, map, value);
		else {
			const jsKey = toJS.toJS(key, "", ctx);
			if (map instanceof Map) map.set(jsKey, toJS.toJS(value, jsKey, ctx));
			else if (map instanceof Set) map.add(jsKey);
			else {
				const stringKey = stringifyKey(key, jsKey, ctx);
				const jsValue = toJS.toJS(value, stringKey, ctx);
				if (stringKey in map) Object.defineProperty(map, stringKey, {
					value: jsValue,
					writable: true,
					enumerable: true,
					configurable: true
				});
				else map[stringKey] = jsValue;
			}
		}
		return map;
	}
	function stringifyKey(key, jsKey, ctx) {
		if (jsKey === null) return "";
		if (typeof jsKey !== "object") return String(jsKey);
		if (identity.isNode(key) && ctx?.doc) {
			const strCtx = stringify.createStringifyContext(ctx.doc, {});
			strCtx.anchors = /* @__PURE__ */ new Set();
			for (const node of ctx.anchors.keys()) strCtx.anchors.add(node.anchor);
			strCtx.inFlow = true;
			strCtx.inStringifyKey = true;
			const strKey = key.toString(strCtx);
			if (!ctx.mapKeyWarned) {
				let jsonStr = JSON.stringify(strKey);
				if (jsonStr.length > 40) jsonStr = jsonStr.substring(0, 36) + "...\\"";
				log.warn(ctx.doc.options.logLevel, \`Keys with collection values will be stringified due to JS Object restrictions: \${jsonStr}. Set mapAsMap: true to use object keys.\`);
				ctx.mapKeyWarned = true;
			}
			return strKey;
		}
		return JSON.stringify(jsKey);
	}
	exports.addPairToJSMap = addPairToJSMap;
}));
// node_modules/yaml/dist/nodes/Pair.js
var require_Pair = /* @__PURE__ */ __commonJSMin(((exports) => {
	var createNode = require_createNode();
	var stringifyPair = require_stringifyPair();
	var addPairToJSMap = require_addPairToJSMap();
	var identity = require_identity();
	function createPair(key, value, ctx) {
		return new Pair(createNode.createNode(key, void 0, ctx), createNode.createNode(value, void 0, ctx));
	}
	var Pair = class Pair {
		constructor(key, value = null) {
			Object.defineProperty(this, identity.NODE_TYPE, { value: identity.PAIR });
			this.key = key;
			this.value = value;
		}
		clone(schema) {
			let { key, value } = this;
			if (identity.isNode(key)) key = key.clone(schema);
			if (identity.isNode(value)) value = value.clone(schema);
			return new Pair(key, value);
		}
		toJSON(_, ctx) {
			const pair = ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
			return addPairToJSMap.addPairToJSMap(ctx, pair, this);
		}
		toString(ctx, onComment, onChompKeep) {
			return ctx?.doc ? stringifyPair.stringifyPair(this, ctx, onComment, onChompKeep) : JSON.stringify(this);
		}
	};
	exports.Pair = Pair;
	exports.createPair = createPair;
}));
// node_modules/yaml/dist/stringify/stringifyCollection.js
var require_stringifyCollection = /* @__PURE__ */ __commonJSMin(((exports) => {
	var identity = require_identity();
	var stringify = require_stringify();
	var stringifyComment = require_stringifyComment();
	function stringifyCollection(collection, ctx, options) {
		return (ctx.inFlow ?? collection.flow ? stringifyFlowCollection : stringifyBlockCollection)(collection, ctx, options);
	}
	function stringifyBlockCollection({ comment, items }, ctx, { blockItemPrefix, flowChars, itemIndent, onChompKeep, onComment }) {
		const { indent, options: { commentString } } = ctx;
		const itemCtx = Object.assign({}, ctx, {
			indent: itemIndent,
			type: null
		});
		let chompKeep = false;
		const lines = [];
		for (let i = 0; i < items.length; ++i) {
			const item = items[i];
			let comment = null;
			if (identity.isNode(item)) {
				if (!chompKeep && item.spaceBefore) lines.push("");
				addCommentBefore(ctx, lines, item.commentBefore, chompKeep);
				if (item.comment) comment = item.comment;
			} else if (identity.isPair(item)) {
				const ik = identity.isNode(item.key) ? item.key : null;
				if (ik) {
					if (!chompKeep && ik.spaceBefore) lines.push("");
					addCommentBefore(ctx, lines, ik.commentBefore, chompKeep);
				}
			}
			chompKeep = false;
			let str = stringify.stringify(item, itemCtx, () => comment = null, () => chompKeep = true);
			if (comment) str += stringifyComment.lineComment(str, itemIndent, commentString(comment));
			if (chompKeep && comment) chompKeep = false;
			lines.push(blockItemPrefix + str);
		}
		let str;
		if (lines.length === 0) str = flowChars.start + flowChars.end;
		else {
			str = lines[0];
			for (let i = 1; i < lines.length; ++i) {
				const line = lines[i];
				str += line ? \`\\n\${indent}\${line}\` : "\\n";
			}
		}
		if (comment) {
			str += "\\n" + stringifyComment.indentComment(commentString(comment), indent);
			if (onComment) onComment();
		} else if (chompKeep && onChompKeep) onChompKeep();
		return str;
	}
	function stringifyFlowCollection({ items }, ctx, { flowChars, itemIndent }) {
		const { indent, indentStep, flowCollectionPadding: fcPadding, options: { commentString } } = ctx;
		itemIndent += indentStep;
		const itemCtx = Object.assign({}, ctx, {
			indent: itemIndent,
			inFlow: true,
			type: null
		});
		let reqNewline = false;
		let linesAtValue = 0;
		const lines = [];
		for (let i = 0; i < items.length; ++i) {
			const item = items[i];
			let comment = null;
			if (identity.isNode(item)) {
				if (item.spaceBefore) lines.push("");
				addCommentBefore(ctx, lines, item.commentBefore, false);
				if (item.comment) comment = item.comment;
			} else if (identity.isPair(item)) {
				const ik = identity.isNode(item.key) ? item.key : null;
				if (ik) {
					if (ik.spaceBefore) lines.push("");
					addCommentBefore(ctx, lines, ik.commentBefore, false);
					if (ik.comment) reqNewline = true;
				}
				const iv = identity.isNode(item.value) ? item.value : null;
				if (iv) {
					if (iv.comment) comment = iv.comment;
					if (iv.commentBefore) reqNewline = true;
				} else if (item.value == null && ik?.comment) comment = ik.comment;
			}
			if (comment) reqNewline = true;
			let str = stringify.stringify(item, itemCtx, () => comment = null);
			reqNewline || (reqNewline = lines.length > linesAtValue || str.includes("\\n"));
			if (i < items.length - 1) str += ",";
			else if (ctx.options.trailingComma) {
				if (ctx.options.lineWidth > 0) reqNewline || (reqNewline = lines.reduce((sum, line) => sum + line.length + 2, 2) + (str.length + 2) > ctx.options.lineWidth);
				if (reqNewline) str += ",";
			}
			if (comment) str += stringifyComment.lineComment(str, itemIndent, commentString(comment));
			lines.push(str);
			linesAtValue = lines.length;
		}
		const { start, end } = flowChars;
		if (lines.length === 0) return start + end;
		else {
			if (!reqNewline) {
				const len = lines.reduce((sum, line) => sum + line.length + 2, 2);
				reqNewline = ctx.options.lineWidth > 0 && len > ctx.options.lineWidth;
			}
			if (reqNewline) {
				let str = start;
				for (const line of lines) str += line ? \`\\n\${indentStep}\${indent}\${line}\` : "\\n";
				return \`\${str}\\n\${indent}\${end}\`;
			} else return \`\${start}\${fcPadding}\${lines.join(" ")}\${fcPadding}\${end}\`;
		}
	}
	function addCommentBefore({ indent, options: { commentString } }, lines, comment, chompKeep) {
		if (comment && chompKeep) comment = comment.replace(/^\\n+/, "");
		if (comment) {
			const ic = stringifyComment.indentComment(commentString(comment), indent);
			lines.push(ic.trimStart());
		}
	}
	exports.stringifyCollection = stringifyCollection;
}));
// node_modules/yaml/dist/nodes/YAMLMap.js
var require_YAMLMap = /* @__PURE__ */ __commonJSMin(((exports) => {
	var stringifyCollection = require_stringifyCollection();
	var addPairToJSMap = require_addPairToJSMap();
	var Collection = require_Collection();
	var identity = require_identity();
	var Pair = require_Pair();
	var Scalar = require_Scalar();
	function findPair(items, key) {
		const k = identity.isScalar(key) ? key.value : key;
		for (const it of items) if (identity.isPair(it)) {
			if (it.key === key || it.key === k) return it;
			if (identity.isScalar(it.key) && it.key.value === k) return it;
		}
	}
	var YAMLMap = class extends Collection.Collection {
		static get tagName() {
			return "tag:yaml.org,2002:map";
		}
		constructor(schema) {
			super(identity.MAP, schema);
			this.items = [];
		}
		/**
		* A generic collection parsing method that can be extended
		* to other node classes that inherit from YAMLMap
		*/
		static from(schema, obj, ctx) {
			const { keepUndefined, replacer } = ctx;
			const map = new this(schema);
			const add = (key, value) => {
				if (typeof replacer === "function") value = replacer.call(obj, key, value);
				else if (Array.isArray(replacer) && !replacer.includes(key)) return;
				if (value !== void 0 || keepUndefined) map.items.push(Pair.createPair(key, value, ctx));
			};
			if (obj instanceof Map) for (const [key, value] of obj) add(key, value);
			else if (obj && typeof obj === "object") for (const key of Object.keys(obj)) add(key, obj[key]);
			if (typeof schema.sortMapEntries === "function") map.items.sort(schema.sortMapEntries);
			return map;
		}
		/**
		* Adds a value to the collection.
		*
		* @param overwrite - If not set \`true\`, using a key that is already in the
		*   collection will throw. Otherwise, overwrites the previous value.
		*/
		add(pair, overwrite) {
			let _pair;
			if (identity.isPair(pair)) _pair = pair;
			else if (!pair || typeof pair !== "object" || !("key" in pair)) _pair = new Pair.Pair(pair, pair?.value);
			else _pair = new Pair.Pair(pair.key, pair.value);
			const prev = findPair(this.items, _pair.key);
			const sortEntries = this.schema?.sortMapEntries;
			if (prev) {
				if (!overwrite) throw new Error(\`Key \${_pair.key} already set\`);
				if (identity.isScalar(prev.value) && Scalar.isScalarValue(_pair.value)) prev.value.value = _pair.value;
				else prev.value = _pair.value;
			} else if (sortEntries) {
				const i = this.items.findIndex((item) => sortEntries(_pair, item) < 0);
				if (i === -1) this.items.push(_pair);
				else this.items.splice(i, 0, _pair);
			} else this.items.push(_pair);
		}
		delete(key) {
			const it = findPair(this.items, key);
			if (!it) return false;
			return this.items.splice(this.items.indexOf(it), 1).length > 0;
		}
		get(key, keepScalar) {
			const node = findPair(this.items, key)?.value;
			return (!keepScalar && identity.isScalar(node) ? node.value : node) ?? void 0;
		}
		has(key) {
			return !!findPair(this.items, key);
		}
		set(key, value) {
			this.add(new Pair.Pair(key, value), true);
		}
		/**
		* @param ctx - Conversion context, originally set in Document#toJS()
		* @param {Class} Type - If set, forces the returned collection type
		* @returns Instance of Type, Map, or Object
		*/
		toJSON(_, ctx, Type) {
			const map = Type ? new Type() : ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
			if (ctx?.onCreate) ctx.onCreate(map);
			for (const item of this.items) addPairToJSMap.addPairToJSMap(ctx, map, item);
			return map;
		}
		toString(ctx, onComment, onChompKeep) {
			if (!ctx) return JSON.stringify(this);
			for (const item of this.items) if (!identity.isPair(item)) throw new Error(\`Map items must all be pairs; found \${JSON.stringify(item)} instead\`);
			if (!ctx.allNullValues && this.hasAllNullValues(false)) ctx = Object.assign({}, ctx, { allNullValues: true });
			return stringifyCollection.stringifyCollection(this, ctx, {
				blockItemPrefix: "",
				flowChars: {
					start: "{",
					end: "}"
				},
				itemIndent: ctx.indent || "",
				onChompKeep,
				onComment
			});
		}
	};
	exports.YAMLMap = YAMLMap;
	exports.findPair = findPair;
}));
// node_modules/yaml/dist/schema/common/map.js
var require_map = /* @__PURE__ */ __commonJSMin(((exports) => {
	var identity = require_identity();
	var YAMLMap = require_YAMLMap();
	exports.map = {
		collection: "map",
		default: true,
		nodeClass: YAMLMap.YAMLMap,
		tag: "tag:yaml.org,2002:map",
		resolve(map, onError) {
			if (!identity.isMap(map)) onError("Expected a mapping for this tag");
			return map;
		},
		createNode: (schema, obj, ctx) => YAMLMap.YAMLMap.from(schema, obj, ctx)
	};
}));
// node_modules/yaml/dist/nodes/YAMLSeq.js
var require_YAMLSeq = /* @__PURE__ */ __commonJSMin(((exports) => {
	var createNode = require_createNode();
	var stringifyCollection = require_stringifyCollection();
	var Collection = require_Collection();
	var identity = require_identity();
	var Scalar = require_Scalar();
	var toJS = require_toJS();
	var YAMLSeq = class extends Collection.Collection {
		static get tagName() {
			return "tag:yaml.org,2002:seq";
		}
		constructor(schema) {
			super(identity.SEQ, schema);
			this.items = [];
		}
		add(value) {
			this.items.push(value);
		}
		/**
		* Removes a value from the collection.
		*
		* \`key\` must contain a representation of an integer for this to succeed.
		* It may be wrapped in a \`Scalar\`.
		*
		* @returns \`true\` if the item was found and removed.
		*/
		delete(key) {
			const idx = asItemIndex(key);
			if (typeof idx !== "number") return false;
			return this.items.splice(idx, 1).length > 0;
		}
		get(key, keepScalar) {
			const idx = asItemIndex(key);
			if (typeof idx !== "number") return void 0;
			const it = this.items[idx];
			return !keepScalar && identity.isScalar(it) ? it.value : it;
		}
		/**
		* Checks if the collection includes a value with the key \`key\`.
		*
		* \`key\` must contain a representation of an integer for this to succeed.
		* It may be wrapped in a \`Scalar\`.
		*/
		has(key) {
			const idx = asItemIndex(key);
			return typeof idx === "number" && idx < this.items.length;
		}
		/**
		* Sets a value in this collection. For \`!!set\`, \`value\` needs to be a
		* boolean to add/remove the item from the set.
		*
		* If \`key\` does not contain a representation of an integer, this will throw.
		* It may be wrapped in a \`Scalar\`.
		*/
		set(key, value) {
			const idx = asItemIndex(key);
			if (typeof idx !== "number") throw new Error(\`Expected a valid index, not \${key}.\`);
			const prev = this.items[idx];
			if (identity.isScalar(prev) && Scalar.isScalarValue(value)) prev.value = value;
			else this.items[idx] = value;
		}
		toJSON(_, ctx) {
			const seq = [];
			if (ctx?.onCreate) ctx.onCreate(seq);
			let i = 0;
			for (const item of this.items) seq.push(toJS.toJS(item, String(i++), ctx));
			return seq;
		}
		toString(ctx, onComment, onChompKeep) {
			if (!ctx) return JSON.stringify(this);
			return stringifyCollection.stringifyCollection(this, ctx, {
				blockItemPrefix: "- ",
				flowChars: {
					start: "[",
					end: "]"
				},
				itemIndent: (ctx.indent || "") + "  ",
				onChompKeep,
				onComment
			});
		}
		static from(schema, obj, ctx) {
			const { replacer } = ctx;
			const seq = new this(schema);
			if (obj && Symbol.iterator in Object(obj)) {
				let i = 0;
				for (let it of obj) {
					if (typeof replacer === "function") {
						const key = obj instanceof Set ? it : String(i++);
						it = replacer.call(obj, key, it);
					}
					seq.items.push(createNode.createNode(it, void 0, ctx));
				}
			}
			return seq;
		}
	};
	function asItemIndex(key) {
		let idx = identity.isScalar(key) ? key.value : key;
		if (idx && typeof idx === "string") idx = Number(idx);
		return typeof idx === "number" && Number.isInteger(idx) && idx >= 0 ? idx : null;
	}
	exports.YAMLSeq = YAMLSeq;
}));
// node_modules/yaml/dist/schema/common/seq.js
var require_seq = /* @__PURE__ */ __commonJSMin(((exports) => {
	var identity = require_identity();
	var YAMLSeq = require_YAMLSeq();
	exports.seq = {
		collection: "seq",
		default: true,
		nodeClass: YAMLSeq.YAMLSeq,
		tag: "tag:yaml.org,2002:seq",
		resolve(seq, onError) {
			if (!identity.isSeq(seq)) onError("Expected a sequence for this tag");
			return seq;
		},
		createNode: (schema, obj, ctx) => YAMLSeq.YAMLSeq.from(schema, obj, ctx)
	};
}));
// node_modules/yaml/dist/schema/common/string.js
var require_string = /* @__PURE__ */ __commonJSMin(((exports) => {
	var stringifyString = require_stringifyString();
	exports.string = {
		identify: (value) => typeof value === "string",
		default: true,
		tag: "tag:yaml.org,2002:str",
		resolve: (str) => str,
		stringify(item, ctx, onComment, onChompKeep) {
			ctx = Object.assign({ actualString: true }, ctx);
			return stringifyString.stringifyString(item, ctx, onComment, onChompKeep);
		}
	};
}));
// node_modules/yaml/dist/schema/common/null.js
var require_null = /* @__PURE__ */ __commonJSMin(((exports) => {
	var Scalar = require_Scalar();
	var nullTag = {
		identify: (value) => value == null,
		createNode: () => new Scalar.Scalar(null),
		default: true,
		tag: "tag:yaml.org,2002:null",
		test: /^(?:~|[Nn]ull|NULL)?$/,
		resolve: () => new Scalar.Scalar(null),
		stringify: ({ source }, ctx) => typeof source === "string" && nullTag.test.test(source) ? source : ctx.options.nullStr
	};
	exports.nullTag = nullTag;
}));
// node_modules/yaml/dist/schema/core/bool.js
var require_bool$1 = /* @__PURE__ */ __commonJSMin(((exports) => {
	var Scalar = require_Scalar();
	var boolTag = {
		identify: (value) => typeof value === "boolean",
		default: true,
		tag: "tag:yaml.org,2002:bool",
		test: /^(?:[Tt]rue|TRUE|[Ff]alse|FALSE)$/,
		resolve: (str) => new Scalar.Scalar(str[0] === "t" || str[0] === "T"),
		stringify({ source, value }, ctx) {
			if (source && boolTag.test.test(source)) {
				if (value === (source[0] === "t" || source[0] === "T")) return source;
			}
			return value ? ctx.options.trueStr : ctx.options.falseStr;
		}
	};
	exports.boolTag = boolTag;
}));
// node_modules/yaml/dist/stringify/stringifyNumber.js
var require_stringifyNumber = /* @__PURE__ */ __commonJSMin(((exports) => {
	function stringifyNumber({ format, minFractionDigits, tag, value }) {
		if (typeof value === "bigint") return String(value);
		const num = typeof value === "number" ? value : Number(value);
		if (!isFinite(num)) return isNaN(num) ? ".nan" : num < 0 ? "-.inf" : ".inf";
		let n = Object.is(value, -0) ? "-0" : JSON.stringify(value);
		if (!format && minFractionDigits && (!tag || tag === "tag:yaml.org,2002:float") && /^-?\\d/.test(n) && !n.includes("e")) {
			let i = n.indexOf(".");
			if (i < 0) {
				i = n.length;
				n += ".";
			}
			let d = minFractionDigits - (n.length - i - 1);
			while (d-- > 0) n += "0";
		}
		return n;
	}
	exports.stringifyNumber = stringifyNumber;
}));
// node_modules/yaml/dist/schema/core/float.js
var require_float$1 = /* @__PURE__ */ __commonJSMin(((exports) => {
	var Scalar = require_Scalar();
	var stringifyNumber = require_stringifyNumber();
	var floatNaN = {
		identify: (value) => typeof value === "number",
		default: true,
		tag: "tag:yaml.org,2002:float",
		test: /^(?:[-+]?\\.(?:inf|Inf|INF)|\\.nan|\\.NaN|\\.NAN)$/,
		resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
		stringify: stringifyNumber.stringifyNumber
	};
	var floatExp = {
		identify: (value) => typeof value === "number",
		default: true,
		tag: "tag:yaml.org,2002:float",
		format: "EXP",
		test: /^[-+]?(?:\\.[0-9]+|[0-9]+(?:\\.[0-9]*)?)[eE][-+]?[0-9]+$/,
		resolve: (str) => parseFloat(str),
		stringify(node) {
			const num = Number(node.value);
			return isFinite(num) ? num.toExponential() : stringifyNumber.stringifyNumber(node);
		}
	};
	exports.float = {
		identify: (value) => typeof value === "number",
		default: true,
		tag: "tag:yaml.org,2002:float",
		test: /^[-+]?(?:\\.[0-9]+|[0-9]+\\.[0-9]*)$/,
		resolve(str) {
			const node = new Scalar.Scalar(parseFloat(str));
			const dot = str.indexOf(".");
			if (dot !== -1 && str[str.length - 1] === "0") node.minFractionDigits = str.length - dot - 1;
			return node;
		},
		stringify: stringifyNumber.stringifyNumber
	};
	exports.floatExp = floatExp;
	exports.floatNaN = floatNaN;
}));
// node_modules/yaml/dist/schema/core/int.js
var require_int$1 = /* @__PURE__ */ __commonJSMin(((exports) => {
	var stringifyNumber = require_stringifyNumber();
	var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
	var intResolve = (str, offset, radix, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str.substring(offset), radix);
	function intStringify(node, radix, prefix) {
		const { value } = node;
		if (intIdentify(value) && value >= 0) return prefix + value.toString(radix);
		return stringifyNumber.stringifyNumber(node);
	}
	var intOct = {
		identify: (value) => intIdentify(value) && value >= 0,
		default: true,
		tag: "tag:yaml.org,2002:int",
		format: "OCT",
		test: /^0o[0-7]+$/,
		resolve: (str, _onError, opt) => intResolve(str, 2, 8, opt),
		stringify: (node) => intStringify(node, 8, "0o")
	};
	var int = {
		identify: intIdentify,
		default: true,
		tag: "tag:yaml.org,2002:int",
		test: /^[-+]?[0-9]+$/,
		resolve: (str, _onError, opt) => intResolve(str, 0, 10, opt),
		stringify: stringifyNumber.stringifyNumber
	};
	var intHex = {
		identify: (value) => intIdentify(value) && value >= 0,
		default: true,
		tag: "tag:yaml.org,2002:int",
		format: "HEX",
		test: /^0x[0-9a-fA-F]+$/,
		resolve: (str, _onError, opt) => intResolve(str, 2, 16, opt),
		stringify: (node) => intStringify(node, 16, "0x")
	};
	exports.int = int;
	exports.intHex = intHex;
	exports.intOct = intOct;
}));
// node_modules/yaml/dist/schema/core/schema.js
var require_schema$2 = /* @__PURE__ */ __commonJSMin(((exports) => {
	var map = require_map();
	var _null = require_null();
	var seq = require_seq();
	var string = require_string();
	var bool = require_bool$1();
	var float = require_float$1();
	var int = require_int$1();
	exports.schema = [
		map.map,
		seq.seq,
		string.string,
		_null.nullTag,
		bool.boolTag,
		int.intOct,
		int.int,
		int.intHex,
		float.floatNaN,
		float.floatExp,
		float.float
	];
}));
// node_modules/yaml/dist/schema/json/schema.js
var require_schema$1 = /* @__PURE__ */ __commonJSMin(((exports) => {
	var Scalar = require_Scalar();
	var map = require_map();
	var seq = require_seq();
	function intIdentify(value) {
		return typeof value === "bigint" || Number.isInteger(value);
	}
	var stringifyJSON = ({ value }) => JSON.stringify(value);
	var jsonScalars = [
		{
			identify: (value) => typeof value === "string",
			default: true,
			tag: "tag:yaml.org,2002:str",
			resolve: (str) => str,
			stringify: stringifyJSON
		},
		{
			identify: (value) => value == null,
			createNode: () => new Scalar.Scalar(null),
			default: true,
			tag: "tag:yaml.org,2002:null",
			test: /^null$/,
			resolve: () => null,
			stringify: stringifyJSON
		},
		{
			identify: (value) => typeof value === "boolean",
			default: true,
			tag: "tag:yaml.org,2002:bool",
			test: /^true$|^false$/,
			resolve: (str) => str === "true",
			stringify: stringifyJSON
		},
		{
			identify: intIdentify,
			default: true,
			tag: "tag:yaml.org,2002:int",
			test: /^-?(?:0|[1-9][0-9]*)$/,
			resolve: (str, _onError, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str, 10),
			stringify: ({ value }) => intIdentify(value) ? value.toString() : JSON.stringify(value)
		},
		{
			identify: (value) => typeof value === "number",
			default: true,
			tag: "tag:yaml.org,2002:float",
			test: /^-?(?:0|[1-9][0-9]*)(?:\\.[0-9]*)?(?:[eE][-+]?[0-9]+)?$/,
			resolve: (str) => parseFloat(str),
			stringify: stringifyJSON
		}
	];
	exports.schema = [map.map, seq.seq].concat(jsonScalars, {
		default: true,
		tag: "",
		test: /^/,
		resolve(str, onError) {
			onError(\`Unresolved plain scalar \${JSON.stringify(str)}\`);
			return str;
		}
	});
}));
// node_modules/yaml/dist/schema/yaml-1.1/binary.js
var require_binary = /* @__PURE__ */ __commonJSMin(((exports) => {
	var node_buffer = __require("buffer");
	var Scalar = require_Scalar();
	var stringifyString = require_stringifyString();
	exports.binary = {
		identify: (value) => value instanceof Uint8Array,
		default: false,
		tag: "tag:yaml.org,2002:binary",
		/**
		* Returns a Buffer in node and an Uint8Array in browsers
		*
		* To use the resulting buffer as an image, you'll want to do something like:
		*
		*   const blob = new Blob([buffer], { type: 'image/jpeg' })
		*   document.querySelector('#photo').src = URL.createObjectURL(blob)
		*/
		resolve(src, onError) {
			if (typeof node_buffer.Buffer === "function") return node_buffer.Buffer.from(src, "base64");
			else if (typeof atob === "function") {
				const str = atob(src.replace(/[\\n\\r]/g, ""));
				const buffer = new Uint8Array(str.length);
				for (let i = 0; i < str.length; ++i) buffer[i] = str.charCodeAt(i);
				return buffer;
			} else {
				onError("This environment does not support reading binary tags; either Buffer or atob is required");
				return src;
			}
		},
		stringify({ comment, type, value }, ctx, onComment, onChompKeep) {
			if (!value) return "";
			const buf = value;
			let str;
			if (typeof node_buffer.Buffer === "function") str = buf instanceof node_buffer.Buffer ? buf.toString("base64") : node_buffer.Buffer.from(buf.buffer).toString("base64");
			else if (typeof btoa === "function") {
				let s = "";
				for (let i = 0; i < buf.length; ++i) s += String.fromCharCode(buf[i]);
				str = btoa(s);
			} else throw new Error("This environment does not support writing binary tags; either Buffer or btoa is required");
			type ?? (type = Scalar.Scalar.BLOCK_LITERAL);
			if (type !== Scalar.Scalar.QUOTE_DOUBLE) {
				const lineWidth = Math.max(ctx.options.lineWidth - ctx.indent.length, ctx.options.minContentWidth);
				const n = Math.ceil(str.length / lineWidth);
				const lines = new Array(n);
				for (let i = 0, o = 0; i < n; ++i, o += lineWidth) lines[i] = str.substr(o, lineWidth);
				str = lines.join(type === Scalar.Scalar.BLOCK_LITERAL ? "\\n" : " ");
			}
			return stringifyString.stringifyString({
				comment,
				type,
				value: str
			}, ctx, onComment, onChompKeep);
		}
	};
}));
// node_modules/yaml/dist/schema/yaml-1.1/pairs.js
var require_pairs = /* @__PURE__ */ __commonJSMin(((exports) => {
	var identity = require_identity();
	var Pair = require_Pair();
	var Scalar = require_Scalar();
	var YAMLSeq = require_YAMLSeq();
	function resolvePairs(seq, onError) {
		if (identity.isSeq(seq)) for (let i = 0; i < seq.items.length; ++i) {
			let item = seq.items[i];
			if (identity.isPair(item)) continue;
			else if (identity.isMap(item)) {
				if (item.items.length > 1) onError("Each pair must have its own sequence indicator");
				const pair = item.items[0] || new Pair.Pair(new Scalar.Scalar(null));
				if (item.commentBefore) pair.key.commentBefore = pair.key.commentBefore ? \`\${item.commentBefore}\\n\${pair.key.commentBefore}\` : item.commentBefore;
				if (item.comment) {
					const cn = pair.value ?? pair.key;
					cn.comment = cn.comment ? \`\${item.comment}\\n\${cn.comment}\` : item.comment;
				}
				item = pair;
			}
			seq.items[i] = identity.isPair(item) ? item : new Pair.Pair(item);
		}
		else onError("Expected a sequence for this tag");
		return seq;
	}
	function createPairs(schema, iterable, ctx) {
		const { replacer } = ctx;
		const pairs = new YAMLSeq.YAMLSeq(schema);
		pairs.tag = "tag:yaml.org,2002:pairs";
		let i = 0;
		if (iterable && Symbol.iterator in Object(iterable)) for (let it of iterable) {
			if (typeof replacer === "function") it = replacer.call(iterable, String(i++), it);
			let key, value;
			if (Array.isArray(it)) {
				if (it.length === 2) {
					key = it[0];
					value = it[1];
				} else throw new TypeError(\`Expected [key, value] tuple: \${it}\`);
			} else if (it && it instanceof Object) {
				const keys = Object.keys(it);
				if (keys.length === 1) {
					key = keys[0];
					value = it[key];
				} else throw new TypeError(\`Expected tuple with one key, not \${keys.length} keys\`);
			} else key = it;
			pairs.items.push(Pair.createPair(key, value, ctx));
		}
		return pairs;
	}
	var pairs = {
		collection: "seq",
		default: false,
		tag: "tag:yaml.org,2002:pairs",
		resolve: resolvePairs,
		createNode: createPairs
	};
	exports.createPairs = createPairs;
	exports.pairs = pairs;
	exports.resolvePairs = resolvePairs;
}));
// node_modules/yaml/dist/schema/yaml-1.1/omap.js
var require_omap = /* @__PURE__ */ __commonJSMin(((exports) => {
	var identity = require_identity();
	var toJS = require_toJS();
	var YAMLMap = require_YAMLMap();
	var YAMLSeq = require_YAMLSeq();
	var pairs = require_pairs();
	var YAMLOMap = class YAMLOMap extends YAMLSeq.YAMLSeq {
		constructor() {
			super();
			this.add = YAMLMap.YAMLMap.prototype.add.bind(this);
			this.delete = YAMLMap.YAMLMap.prototype.delete.bind(this);
			this.get = YAMLMap.YAMLMap.prototype.get.bind(this);
			this.has = YAMLMap.YAMLMap.prototype.has.bind(this);
			this.set = YAMLMap.YAMLMap.prototype.set.bind(this);
			this.tag = YAMLOMap.tag;
		}
		/**
		* If \`ctx\` is given, the return type is actually \`Map<unknown, unknown>\`,
		* but TypeScript won't allow widening the signature of a child method.
		*/
		toJSON(_, ctx) {
			if (!ctx) return super.toJSON(_);
			const map = /* @__PURE__ */ new Map();
			if (ctx?.onCreate) ctx.onCreate(map);
			for (const pair of this.items) {
				let key, value;
				if (identity.isPair(pair)) {
					key = toJS.toJS(pair.key, "", ctx);
					value = toJS.toJS(pair.value, key, ctx);
				} else key = toJS.toJS(pair, "", ctx);
				if (map.has(key)) throw new Error("Ordered maps must not include duplicate keys");
				map.set(key, value);
			}
			return map;
		}
		static from(schema, iterable, ctx) {
			const pairs$1 = pairs.createPairs(schema, iterable, ctx);
			const omap = new this();
			omap.items = pairs$1.items;
			return omap;
		}
	};
	YAMLOMap.tag = "tag:yaml.org,2002:omap";
	var omap = {
		collection: "seq",
		identify: (value) => value instanceof Map,
		nodeClass: YAMLOMap,
		default: false,
		tag: "tag:yaml.org,2002:omap",
		resolve(seq, onError) {
			const pairs$1 = pairs.resolvePairs(seq, onError);
			const seenKeys = [];
			for (const { key } of pairs$1.items) if (identity.isScalar(key)) {
				if (seenKeys.includes(key.value)) onError(\`Ordered maps must not include duplicate keys: \${key.value}\`);
				else seenKeys.push(key.value);
			}
			return Object.assign(new YAMLOMap(), pairs$1);
		},
		createNode: (schema, iterable, ctx) => YAMLOMap.from(schema, iterable, ctx)
	};
	exports.YAMLOMap = YAMLOMap;
	exports.omap = omap;
}));
// node_modules/yaml/dist/schema/yaml-1.1/bool.js
var require_bool = /* @__PURE__ */ __commonJSMin(((exports) => {
	var Scalar = require_Scalar();
	function boolStringify({ value, source }, ctx) {
		if (source && (value ? trueTag : falseTag).test.test(source)) return source;
		return value ? ctx.options.trueStr : ctx.options.falseStr;
	}
	var trueTag = {
		identify: (value) => value === true,
		default: true,
		tag: "tag:yaml.org,2002:bool",
		test: /^(?:Y|y|[Yy]es|YES|[Tt]rue|TRUE|[Oo]n|ON)$/,
		resolve: () => new Scalar.Scalar(true),
		stringify: boolStringify
	};
	var falseTag = {
		identify: (value) => value === false,
		default: true,
		tag: "tag:yaml.org,2002:bool",
		test: /^(?:N|n|[Nn]o|NO|[Ff]alse|FALSE|[Oo]ff|OFF)$/,
		resolve: () => new Scalar.Scalar(false),
		stringify: boolStringify
	};
	exports.falseTag = falseTag;
	exports.trueTag = trueTag;
}));
// node_modules/yaml/dist/schema/yaml-1.1/float.js
var require_float = /* @__PURE__ */ __commonJSMin(((exports) => {
	var Scalar = require_Scalar();
	var stringifyNumber = require_stringifyNumber();
	var floatNaN = {
		identify: (value) => typeof value === "number",
		default: true,
		tag: "tag:yaml.org,2002:float",
		test: /^(?:[-+]?\\.(?:inf|Inf|INF)|\\.nan|\\.NaN|\\.NAN)$/,
		resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
		stringify: stringifyNumber.stringifyNumber
	};
	var floatExp = {
		identify: (value) => typeof value === "number",
		default: true,
		tag: "tag:yaml.org,2002:float",
		format: "EXP",
		test: /^[-+]?(?:[0-9][0-9_]*)?(?:\\.[0-9_]*)?[eE][-+]?[0-9]+$/,
		resolve: (str) => parseFloat(str.replace(/_/g, "")),
		stringify(node) {
			const num = Number(node.value);
			return isFinite(num) ? num.toExponential() : stringifyNumber.stringifyNumber(node);
		}
	};
	exports.float = {
		identify: (value) => typeof value === "number",
		default: true,
		tag: "tag:yaml.org,2002:float",
		test: /^[-+]?(?:[0-9][0-9_]*)?\\.[0-9_]*$/,
		resolve(str) {
			const node = new Scalar.Scalar(parseFloat(str.replace(/_/g, "")));
			const dot = str.indexOf(".");
			if (dot !== -1) {
				const f = str.substring(dot + 1).replace(/_/g, "");
				if (f[f.length - 1] === "0") node.minFractionDigits = f.length;
			}
			return node;
		},
		stringify: stringifyNumber.stringifyNumber
	};
	exports.floatExp = floatExp;
	exports.floatNaN = floatNaN;
}));
// node_modules/yaml/dist/schema/yaml-1.1/int.js
var require_int = /* @__PURE__ */ __commonJSMin(((exports) => {
	var stringifyNumber = require_stringifyNumber();
	var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
	function intResolve(str, offset, radix, { intAsBigInt }) {
		const sign = str[0];
		if (sign === "-" || sign === "+") offset += 1;
		str = str.substring(offset).replace(/_/g, "");
		if (intAsBigInt) {
			switch (radix) {
				case 2:
					str = \`0b\${str}\`;
					break;
				case 8:
					str = \`0o\${str}\`;
					break;
				case 16: str = \`0x\${str}\`;
			}
			const n = BigInt(str);
			return sign === "-" ? BigInt(-1) * n : n;
		}
		const n = parseInt(str, radix);
		return sign === "-" ? -1 * n : n;
	}
	function intStringify(node, radix, prefix) {
		const { value } = node;
		if (intIdentify(value)) {
			const str = value.toString(radix);
			return value < 0 ? "-" + prefix + str.substr(1) : prefix + str;
		}
		return stringifyNumber.stringifyNumber(node);
	}
	var intBin = {
		identify: intIdentify,
		default: true,
		tag: "tag:yaml.org,2002:int",
		format: "BIN",
		test: /^[-+]?0b[0-1_]+$/,
		resolve: (str, _onError, opt) => intResolve(str, 2, 2, opt),
		stringify: (node) => intStringify(node, 2, "0b")
	};
	var intOct = {
		identify: intIdentify,
		default: true,
		tag: "tag:yaml.org,2002:int",
		format: "OCT",
		test: /^[-+]?0[0-7_]+$/,
		resolve: (str, _onError, opt) => intResolve(str, 1, 8, opt),
		stringify: (node) => intStringify(node, 8, "0")
	};
	var int = {
		identify: intIdentify,
		default: true,
		tag: "tag:yaml.org,2002:int",
		test: /^[-+]?[0-9][0-9_]*$/,
		resolve: (str, _onError, opt) => intResolve(str, 0, 10, opt),
		stringify: stringifyNumber.stringifyNumber
	};
	var intHex = {
		identify: intIdentify,
		default: true,
		tag: "tag:yaml.org,2002:int",
		format: "HEX",
		test: /^[-+]?0x[0-9a-fA-F_]+$/,
		resolve: (str, _onError, opt) => intResolve(str, 2, 16, opt),
		stringify: (node) => intStringify(node, 16, "0x")
	};
	exports.int = int;
	exports.intBin = intBin;
	exports.intHex = intHex;
	exports.intOct = intOct;
}));
// node_modules/yaml/dist/schema/yaml-1.1/set.js
var require_set = /* @__PURE__ */ __commonJSMin(((exports) => {
	var identity = require_identity();
	var Pair = require_Pair();
	var YAMLMap = require_YAMLMap();
	var YAMLSet = class YAMLSet extends YAMLMap.YAMLMap {
		constructor(schema) {
			super(schema);
			this.tag = YAMLSet.tag;
		}
		add(key) {
			let pair;
			if (identity.isPair(key)) pair = key;
			else if (key && typeof key === "object" && "key" in key && "value" in key && key.value === null) pair = new Pair.Pair(key.key, null);
			else pair = new Pair.Pair(key, null);
			if (!YAMLMap.findPair(this.items, pair.key)) this.items.push(pair);
		}
		/**
		* If \`keepPair\` is \`true\`, returns the Pair matching \`key\`.
		* Otherwise, returns the value of that Pair's key.
		*/
		get(key, keepPair) {
			const pair = YAMLMap.findPair(this.items, key);
			return !keepPair && identity.isPair(pair) ? identity.isScalar(pair.key) ? pair.key.value : pair.key : pair;
		}
		set(key, value) {
			if (typeof value !== "boolean") throw new Error(\`Expected boolean value for set(key, value) in a YAML set, not \${typeof value}\`);
			const prev = YAMLMap.findPair(this.items, key);
			if (prev && !value) this.items.splice(this.items.indexOf(prev), 1);
			else if (!prev && value) this.items.push(new Pair.Pair(key));
		}
		toJSON(_, ctx) {
			return super.toJSON(_, ctx, Set);
		}
		toString(ctx, onComment, onChompKeep) {
			if (!ctx) return JSON.stringify(this);
			if (this.hasAllNullValues(true)) return super.toString(Object.assign({}, ctx, { allNullValues: true }), onComment, onChompKeep);
			else throw new Error("Set items must all have null values");
		}
		static from(schema, iterable, ctx) {
			const { replacer } = ctx;
			const set = new this(schema);
			if (iterable && Symbol.iterator in Object(iterable)) for (let value of iterable) {
				if (typeof replacer === "function") value = replacer.call(iterable, value, value);
				set.items.push(Pair.createPair(value, null, ctx));
			}
			return set;
		}
	};
	YAMLSet.tag = "tag:yaml.org,2002:set";
	var set = {
		collection: "map",
		identify: (value) => value instanceof Set,
		nodeClass: YAMLSet,
		default: false,
		tag: "tag:yaml.org,2002:set",
		createNode: (schema, iterable, ctx) => YAMLSet.from(schema, iterable, ctx),
		resolve(map, onError) {
			if (identity.isMap(map)) {
				if (map.hasAllNullValues(true)) return Object.assign(new YAMLSet(), map);
				else onError("Set items must all have null values");
			} else onError("Expected a mapping for this tag");
			return map;
		}
	};
	exports.YAMLSet = YAMLSet;
	exports.set = set;
}));
// node_modules/yaml/dist/schema/yaml-1.1/timestamp.js
var require_timestamp = /* @__PURE__ */ __commonJSMin(((exports) => {
	var stringifyNumber = require_stringifyNumber();
	/** Internal types handle bigint as number, because TS can't figure it out. */
	function parseSexagesimal(str, asBigInt) {
		const sign = str[0];
		const parts = sign === "-" || sign === "+" ? str.substring(1) : str;
		const num = (n) => asBigInt ? BigInt(n) : Number(n);
		const res = parts.replace(/_/g, "").split(":").reduce((res, p) => res * num(60) + num(p), num(0));
		return sign === "-" ? num(-1) * res : res;
	}
	/**
	* hhhh:mm:ss.sss
	*
	* Internal types handle bigint as number, because TS can't figure it out.
	*/
	function stringifySexagesimal(node) {
		let { value } = node;
		let num = (n) => n;
		if (typeof value === "bigint") num = (n) => BigInt(n);
		else if (isNaN(value) || !isFinite(value)) return stringifyNumber.stringifyNumber(node);
		let sign = "";
		if (value < 0) {
			sign = "-";
			value *= num(-1);
		}
		const _60 = num(60);
		const parts = [value % _60];
		if (value < 60) parts.unshift(0);
		else {
			value = (value - parts[0]) / _60;
			parts.unshift(value % _60);
			if (value >= 60) {
				value = (value - parts[0]) / _60;
				parts.unshift(value);
			}
		}
		return sign + parts.map((n) => String(n).padStart(2, "0")).join(":").replace(/000000\\d*$/, "");
	}
	var intTime = {
		identify: (value) => typeof value === "bigint" || Number.isInteger(value),
		default: true,
		tag: "tag:yaml.org,2002:int",
		format: "TIME",
		test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+$/,
		resolve: (str, _onError, { intAsBigInt }) => parseSexagesimal(str, intAsBigInt),
		stringify: stringifySexagesimal
	};
	var floatTime = {
		identify: (value) => typeof value === "number",
		default: true,
		tag: "tag:yaml.org,2002:float",
		format: "TIME",
		test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+\\.[0-9_]*$/,
		resolve: (str) => parseSexagesimal(str, false),
		stringify: stringifySexagesimal
	};
	var timestamp = {
		identify: (value) => value instanceof Date,
		default: true,
		tag: "tag:yaml.org,2002:timestamp",
		test: RegExp("^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})(?:(?:t|T|[ \\\\t]+)([0-9]{1,2}):([0-9]{1,2}):([0-9]{1,2}(\\\\.[0-9]+)?)(?:[ \\\\t]*(Z|[-+][012]?[0-9](?::[0-9]{2})?))?)?$"),
		resolve(str) {
			const match = str.match(timestamp.test);
			if (!match) throw new Error("!!timestamp expects a date, starting with yyyy-mm-dd");
			const [, year, month, day, hour, minute, second] = match.map(Number);
			const millisec = match[7] ? Number((match[7] + "00").substr(1, 3)) : 0;
			let date = Date.UTC(year, month - 1, day, hour || 0, minute || 0, second || 0, millisec);
			const tz = match[8];
			if (tz && tz !== "Z") {
				let d = parseSexagesimal(tz, false);
				if (Math.abs(d) < 30) d *= 60;
				date -= 6e4 * d;
			}
			return new Date(date);
		},
		stringify: ({ value }) => value?.toISOString().replace(/(T00:00:00)?\\.000Z$/, "") ?? ""
	};
	exports.floatTime = floatTime;
	exports.intTime = intTime;
	exports.timestamp = timestamp;
}));
// node_modules/yaml/dist/schema/yaml-1.1/schema.js
var require_schema = /* @__PURE__ */ __commonJSMin(((exports) => {
	var map = require_map();
	var _null = require_null();
	var seq = require_seq();
	var string = require_string();
	var binary = require_binary();
	var bool = require_bool();
	var float = require_float();
	var int = require_int();
	var merge = require_merge();
	var omap = require_omap();
	var pairs = require_pairs();
	var set = require_set();
	var timestamp = require_timestamp();
	exports.schema = [
		map.map,
		seq.seq,
		string.string,
		_null.nullTag,
		bool.trueTag,
		bool.falseTag,
		int.intBin,
		int.intOct,
		int.int,
		int.intHex,
		float.floatNaN,
		float.floatExp,
		float.float,
		binary.binary,
		merge.merge,
		omap.omap,
		pairs.pairs,
		set.set,
		timestamp.intTime,
		timestamp.floatTime,
		timestamp.timestamp
	];
}));
// node_modules/yaml/dist/schema/tags.js
var require_tags = /* @__PURE__ */ __commonJSMin(((exports) => {
	var map = require_map();
	var _null = require_null();
	var seq = require_seq();
	var string = require_string();
	var bool = require_bool$1();
	var float = require_float$1();
	var int = require_int$1();
	var schema = require_schema$2();
	var schema$1 = require_schema$1();
	var binary = require_binary();
	var merge = require_merge();
	var omap = require_omap();
	var pairs = require_pairs();
	var schema$2 = require_schema();
	var set = require_set();
	var timestamp = require_timestamp();
	var schemas = /* @__PURE__ */ new Map([
		["core", schema.schema],
		["failsafe", [
			map.map,
			seq.seq,
			string.string
		]],
		["json", schema$1.schema],
		["yaml11", schema$2.schema],
		["yaml-1.1", schema$2.schema]
	]);
	var tagsByName = {
		binary: binary.binary,
		bool: bool.boolTag,
		float: float.float,
		floatExp: float.floatExp,
		floatNaN: float.floatNaN,
		floatTime: timestamp.floatTime,
		int: int.int,
		intHex: int.intHex,
		intOct: int.intOct,
		intTime: timestamp.intTime,
		map: map.map,
		merge: merge.merge,
		null: _null.nullTag,
		omap: omap.omap,
		pairs: pairs.pairs,
		seq: seq.seq,
		set: set.set,
		timestamp: timestamp.timestamp
	};
	function getTags(customTags, schemaName, addMergeTag) {
		const schemaTags = schemas.get(schemaName);
		if (schemaTags && !customTags) return addMergeTag && !schemaTags.includes(merge.merge) ? schemaTags.concat(merge.merge) : schemaTags.slice();
		let tags = schemaTags;
		if (!tags) {
			if (Array.isArray(customTags)) tags = [];
			else {
				const keys = Array.from(schemas.keys()).filter((key) => key !== "yaml11").map((key) => JSON.stringify(key)).join(", ");
				throw new Error(\`Unknown schema "\${schemaName}"; use one of \${keys} or define customTags array\`);
			}
		}
		if (Array.isArray(customTags)) for (const tag of customTags) tags = tags.concat(tag);
		else if (typeof customTags === "function") tags = customTags(tags.slice());
		if (addMergeTag) tags = tags.concat(merge.merge);
		return tags.reduce((tags, tag) => {
			const tagObj = typeof tag === "string" ? tagsByName[tag] : tag;
			if (!tagObj) {
				const tagName = JSON.stringify(tag);
				const keys = Object.keys(tagsByName).map((key) => JSON.stringify(key)).join(", ");
				throw new Error(\`Unknown custom tag \${tagName}; use one of \${keys}\`);
			}
			if (!tags.includes(tagObj)) tags.push(tagObj);
			return tags;
		}, []);
	}
	exports.coreKnownTags = {
		"tag:yaml.org,2002:binary": binary.binary,
		"tag:yaml.org,2002:merge": merge.merge,
		"tag:yaml.org,2002:omap": omap.omap,
		"tag:yaml.org,2002:pairs": pairs.pairs,
		"tag:yaml.org,2002:set": set.set,
		"tag:yaml.org,2002:timestamp": timestamp.timestamp
	};
	exports.getTags = getTags;
}));
// node_modules/yaml/dist/schema/Schema.js
var require_Schema = /* @__PURE__ */ __commonJSMin(((exports) => {
	var identity = require_identity();
	var map = require_map();
	var seq = require_seq();
	var string = require_string();
	var tags = require_tags();
	var sortMapEntriesByKey = (a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
	exports.Schema = class Schema {
		constructor({ compat, customTags, merge, resolveKnownTags, schema, sortMapEntries, toStringDefaults }) {
			this.compat = Array.isArray(compat) ? tags.getTags(compat, "compat") : compat ? tags.getTags(null, compat) : null;
			this.name = typeof schema === "string" && schema || "core";
			this.knownTags = resolveKnownTags ? tags.coreKnownTags : {};
			this.tags = tags.getTags(customTags, this.name, merge);
			this.toStringOptions = toStringDefaults ?? null;
			Object.defineProperty(this, identity.MAP, { value: map.map });
			Object.defineProperty(this, identity.SCALAR, { value: string.string });
			Object.defineProperty(this, identity.SEQ, { value: seq.seq });
			this.sortMapEntries = typeof sortMapEntries === "function" ? sortMapEntries : sortMapEntries === true ? sortMapEntriesByKey : null;
		}
		clone() {
			const copy = Object.create(Schema.prototype, Object.getOwnPropertyDescriptors(this));
			copy.tags = this.tags.slice();
			return copy;
		}
	};
}));
// node_modules/yaml/dist/stringify/stringifyDocument.js
var require_stringifyDocument = /* @__PURE__ */ __commonJSMin(((exports) => {
	var identity = require_identity();
	var stringify = require_stringify();
	var stringifyComment = require_stringifyComment();
	function stringifyDocument(doc, options) {
		const lines = [];
		let hasDirectives = options.directives === true;
		if (options.directives !== false && doc.directives) {
			const dir = doc.directives.toString(doc);
			if (dir) {
				lines.push(dir);
				hasDirectives = true;
			} else if (doc.directives.docStart) hasDirectives = true;
		}
		if (hasDirectives) lines.push("---");
		const ctx = stringify.createStringifyContext(doc, options);
		const { commentString } = ctx.options;
		if (doc.commentBefore) {
			if (lines.length !== 1) lines.unshift("");
			const cs = commentString(doc.commentBefore);
			lines.unshift(stringifyComment.indentComment(cs, ""));
		}
		let chompKeep = false;
		let contentComment = null;
		if (doc.contents) {
			if (identity.isNode(doc.contents)) {
				if (doc.contents.spaceBefore && hasDirectives) lines.push("");
				if (doc.contents.commentBefore) {
					const cs = commentString(doc.contents.commentBefore);
					lines.push(stringifyComment.indentComment(cs, ""));
				}
				ctx.forceBlockIndent = !!doc.comment;
				contentComment = doc.contents.comment;
			}
			const onChompKeep = contentComment ? void 0 : () => chompKeep = true;
			let body = stringify.stringify(doc.contents, ctx, () => contentComment = null, onChompKeep);
			if (contentComment) body += stringifyComment.lineComment(body, "", commentString(contentComment));
			if ((body[0] === "|" || body[0] === ">") && lines[lines.length - 1] === "---") lines[lines.length - 1] = \`--- \${body}\`;
			else lines.push(body);
		} else lines.push(stringify.stringify(doc.contents, ctx));
		if (doc.directives?.docEnd) {
			if (doc.comment) {
				const cs = commentString(doc.comment);
				if (cs.includes("\\n")) {
					lines.push("...");
					lines.push(stringifyComment.indentComment(cs, ""));
				} else lines.push(\`... \${cs}\`);
			} else lines.push("...");
		} else {
			let dc = doc.comment;
			if (dc && chompKeep) dc = dc.replace(/^\\n+/, "");
			if (dc) {
				if ((!chompKeep || contentComment) && lines[lines.length - 1] !== "") lines.push("");
				lines.push(stringifyComment.indentComment(commentString(dc), ""));
			}
		}
		return lines.join("\\n") + "\\n";
	}
	exports.stringifyDocument = stringifyDocument;
}));
// node_modules/yaml/dist/doc/Document.js
var require_Document = /* @__PURE__ */ __commonJSMin(((exports) => {
	var Alias = require_Alias();
	var Collection = require_Collection();
	var identity = require_identity();
	var Pair = require_Pair();
	var toJS = require_toJS();
	var Schema = require_Schema();
	var stringifyDocument = require_stringifyDocument();
	var anchors = require_anchors();
	var applyReviver = require_applyReviver();
	var createNode = require_createNode();
	var directives = require_directives();
	function assertCollection(contents) {
		if (identity.isCollection(contents)) return true;
		throw new Error("Expected a YAML collection as document contents");
	}
	exports.Document = class Document {
		constructor(value, replacer, options) {
			/** A comment before this Document */
			this.commentBefore = null;
			/** A comment immediately after this Document */
			this.comment = null;
			/** Errors encountered during parsing. */
			this.errors = [];
			/** Warnings encountered during parsing. */
			this.warnings = [];
			Object.defineProperty(this, identity.NODE_TYPE, { value: identity.DOC });
			let _replacer = null;
			if (typeof replacer === "function" || Array.isArray(replacer)) _replacer = replacer;
			else if (options === void 0 && replacer) {
				options = replacer;
				replacer = void 0;
			}
			const opt = Object.assign({
				intAsBigInt: false,
				keepSourceTokens: false,
				logLevel: "warn",
				prettyErrors: true,
				strict: true,
				stringKeys: false,
				uniqueKeys: true,
				version: "1.2"
			}, options);
			this.options = opt;
			let { version } = opt;
			if (options?._directives) {
				this.directives = options._directives.atDocument();
				if (this.directives.yaml.explicit) version = this.directives.yaml.version;
			} else this.directives = new directives.Directives({ version });
			this.setSchema(version, options);
			this.contents = value === void 0 ? null : this.createNode(value, _replacer, options);
		}
		/**
		* Create a deep copy of this Document and its contents.
		*
		* Custom Node values that inherit from \`Object\` still refer to their original instances.
		*/
		clone() {
			const copy = Object.create(Document.prototype, { [identity.NODE_TYPE]: { value: identity.DOC } });
			copy.commentBefore = this.commentBefore;
			copy.comment = this.comment;
			copy.errors = this.errors.slice();
			copy.warnings = this.warnings.slice();
			copy.options = Object.assign({}, this.options);
			if (this.directives) copy.directives = this.directives.clone();
			copy.schema = this.schema.clone();
			copy.contents = identity.isNode(this.contents) ? this.contents.clone(copy.schema) : this.contents;
			if (this.range) copy.range = this.range.slice();
			return copy;
		}
		/** Adds a value to the document. */
		add(value) {
			if (assertCollection(this.contents)) this.contents.add(value);
		}
		/** Adds a value to the document. */
		addIn(path, value) {
			if (assertCollection(this.contents)) this.contents.addIn(path, value);
		}
		/**
		* Create a new \`Alias\` node, ensuring that the target \`node\` has the required anchor.
		*
		* If \`node\` already has an anchor, \`name\` is ignored.
		* Otherwise, the \`node.anchor\` value will be set to \`name\`,
		* or if an anchor with that name is already present in the document,
		* \`name\` will be used as a prefix for a new unique anchor.
		* If \`name\` is undefined, the generated anchor will use 'a' as a prefix.
		*/
		createAlias(node, name) {
			if (!node.anchor) {
				const prev = anchors.anchorNames(this);
				node.anchor = !name || prev.has(name) ? anchors.findNewAnchor(name || "a", prev) : name;
			}
			return new Alias.Alias(node.anchor);
		}
		createNode(value, replacer, options) {
			let _replacer = void 0;
			if (typeof replacer === "function") {
				value = replacer.call({ "": value }, "", value);
				_replacer = replacer;
			} else if (Array.isArray(replacer)) {
				const keyToStr = (v) => typeof v === "number" || v instanceof String || v instanceof Number;
				const asStr = replacer.filter(keyToStr).map(String);
				if (asStr.length > 0) replacer = replacer.concat(asStr);
				_replacer = replacer;
			} else if (options === void 0 && replacer) {
				options = replacer;
				replacer = void 0;
			}
			const { aliasDuplicateObjects, anchorPrefix, flow, keepUndefined, onTagObj, tag } = options ?? {};
			const { onAnchor, setAnchors, sourceObjects } = anchors.createNodeAnchors(this, anchorPrefix || "a");
			const ctx = {
				aliasDuplicateObjects: aliasDuplicateObjects ?? true,
				keepUndefined: keepUndefined ?? false,
				onAnchor,
				onTagObj,
				replacer: _replacer,
				schema: this.schema,
				sourceObjects
			};
			const node = createNode.createNode(value, tag, ctx);
			if (flow && identity.isCollection(node)) node.flow = true;
			setAnchors();
			return node;
		}
		/**
		* Convert a key and a value into a \`Pair\` using the current schema,
		* recursively wrapping all values as \`Scalar\` or \`Collection\` nodes.
		*/
		createPair(key, value, options = {}) {
			const k = this.createNode(key, null, options);
			const v = this.createNode(value, null, options);
			return new Pair.Pair(k, v);
		}
		/**
		* Removes a value from the document.
		* @returns \`true\` if the item was found and removed.
		*/
		delete(key) {
			return assertCollection(this.contents) ? this.contents.delete(key) : false;
		}
		/**
		* Removes a value from the document.
		* @returns \`true\` if the item was found and removed.
		*/
		deleteIn(path) {
			if (Collection.isEmptyPath(path)) {
				if (this.contents == null) return false;
				this.contents = null;
				return true;
			}
			return assertCollection(this.contents) ? this.contents.deleteIn(path) : false;
		}
		/**
		* Returns item at \`key\`, or \`undefined\` if not found. By default unwraps
		* scalar values from their surrounding node; to disable set \`keepScalar\` to
		* \`true\` (collections are always returned intact).
		*/
		get(key, keepScalar) {
			return identity.isCollection(this.contents) ? this.contents.get(key, keepScalar) : void 0;
		}
		/**
		* Returns item at \`path\`, or \`undefined\` if not found. By default unwraps
		* scalar values from their surrounding node; to disable set \`keepScalar\` to
		* \`true\` (collections are always returned intact).
		*/
		getIn(path, keepScalar) {
			if (Collection.isEmptyPath(path)) return !keepScalar && identity.isScalar(this.contents) ? this.contents.value : this.contents;
			return identity.isCollection(this.contents) ? this.contents.getIn(path, keepScalar) : void 0;
		}
		/**
		* Checks if the document includes a value with the key \`key\`.
		*/
		has(key) {
			return identity.isCollection(this.contents) ? this.contents.has(key) : false;
		}
		/**
		* Checks if the document includes a value at \`path\`.
		*/
		hasIn(path) {
			if (Collection.isEmptyPath(path)) return this.contents !== void 0;
			return identity.isCollection(this.contents) ? this.contents.hasIn(path) : false;
		}
		/**
		* Sets a value in this document. For \`!!set\`, \`value\` needs to be a
		* boolean to add/remove the item from the set.
		*/
		set(key, value) {
			if (this.contents == null) this.contents = Collection.collectionFromPath(this.schema, [key], value);
			else if (assertCollection(this.contents)) this.contents.set(key, value);
		}
		/**
		* Sets a value in this document. For \`!!set\`, \`value\` needs to be a
		* boolean to add/remove the item from the set.
		*/
		setIn(path, value) {
			if (Collection.isEmptyPath(path)) this.contents = value;
			else if (this.contents == null) this.contents = Collection.collectionFromPath(this.schema, Array.from(path), value);
			else if (assertCollection(this.contents)) this.contents.setIn(path, value);
		}
		/**
		* Change the YAML version and schema used by the document.
		* A \`null\` version disables support for directives, explicit tags, anchors, and aliases.
		* It also requires the \`schema\` option to be given as a \`Schema\` instance value.
		*
		* Overrides all previously set schema options.
		*/
		setSchema(version, options = {}) {
			if (typeof version === "number") version = String(version);
			let opt;
			switch (version) {
				case "1.1":
					if (this.directives) this.directives.yaml.version = "1.1";
					else this.directives = new directives.Directives({ version: "1.1" });
					opt = {
						resolveKnownTags: false,
						schema: "yaml-1.1"
					};
					break;
				case "1.2":
				case "next":
					if (this.directives) this.directives.yaml.version = version;
					else this.directives = new directives.Directives({ version });
					opt = {
						resolveKnownTags: true,
						schema: "core"
					};
					break;
				case null:
					if (this.directives) delete this.directives;
					opt = null;
					break;
				default: {
					const sv = JSON.stringify(version);
					throw new Error(\`Expected '1.1', '1.2' or null as first argument, but found: \${sv}\`);
				}
			}
			if (options.schema instanceof Object) this.schema = options.schema;
			else if (opt) this.schema = new Schema.Schema(Object.assign(opt, options));
			else throw new Error(\`With a null YAML version, the { schema: Schema } option is required\`);
		}
		toJS({ json, jsonArg, mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
			const ctx = {
				anchors: /* @__PURE__ */ new Map(),
				doc: this,
				keep: !json,
				mapAsMap: mapAsMap === true,
				mapKeyWarned: false,
				maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
			};
			const res = toJS.toJS(this.contents, jsonArg ?? "", ctx);
			if (typeof onAnchor === "function") for (const { count, res } of ctx.anchors.values()) onAnchor(res, count);
			return typeof reviver === "function" ? applyReviver.applyReviver(reviver, { "": res }, "", res) : res;
		}
		/**
		* A JSON representation of the document \`contents\`.
		*
		* @param jsonArg Used by \`JSON.stringify\` to indicate the array index or
		*   property name.
		*/
		toJSON(jsonArg, onAnchor) {
			return this.toJS({
				json: true,
				jsonArg,
				mapAsMap: false,
				onAnchor
			});
		}
		/** A YAML representation of the document. */
		toString(options = {}) {
			if (this.errors.length > 0) throw new Error("Document with errors cannot be stringified");
			if ("indent" in options && (!Number.isInteger(options.indent) || Number(options.indent) <= 0)) {
				const s = JSON.stringify(options.indent);
				throw new Error(\`"indent" option must be a positive integer, not \${s}\`);
			}
			return stringifyDocument.stringifyDocument(this, options);
		}
	};
}));
// node_modules/yaml/dist/errors.js
var require_errors = /* @__PURE__ */ __commonJSMin(((exports) => {
	var YAMLError = class extends Error {
		constructor(name, pos, code, message) {
			super();
			this.name = name;
			this.code = code;
			this.message = message;
			this.pos = pos;
		}
	};
	var YAMLParseError = class extends YAMLError {
		constructor(pos, code, message) {
			super("YAMLParseError", pos, code, message);
		}
	};
	var YAMLWarning = class extends YAMLError {
		constructor(pos, code, message) {
			super("YAMLWarning", pos, code, message);
		}
	};
	var prettifyError = (src, lc) => (error) => {
		if (error.pos[0] === -1) return;
		error.linePos = error.pos.map((pos) => lc.linePos(pos));
		const { line, col } = error.linePos[0];
		error.message += \` at line \${line}, column \${col}\`;
		let ci = col - 1;
		let lineStr = src.substring(lc.lineStarts[line - 1], lc.lineStarts[line]).replace(/[\\n\\r]+$/, "");
		if (ci >= 60 && lineStr.length > 80) {
			const trimStart = Math.min(ci - 39, lineStr.length - 79);
			lineStr = "…" + lineStr.substring(trimStart);
			ci -= trimStart - 1;
		}
		if (lineStr.length > 80) lineStr = lineStr.substring(0, 79) + "…";
		if (line > 1 && /^ *$/.test(lineStr.substring(0, ci))) {
			let prev = src.substring(lc.lineStarts[line - 2], lc.lineStarts[line - 1]);
			if (prev.length > 80) prev = prev.substring(0, 79) + "…\\n";
			lineStr = prev + lineStr;
		}
		if (/[^ ]/.test(lineStr)) {
			let count = 1;
			const end = error.linePos[1];
			if (end?.line === line && end.col > col) count = Math.max(1, Math.min(end.col - col, 80 - ci));
			const pointer = " ".repeat(ci) + "^".repeat(count);
			error.message += \`:\\n\\n\${lineStr}\\n\${pointer}\\n\`;
		}
	};
	exports.YAMLError = YAMLError;
	exports.YAMLParseError = YAMLParseError;
	exports.YAMLWarning = YAMLWarning;
	exports.prettifyError = prettifyError;
}));
// node_modules/yaml/dist/compose/resolve-props.js
var require_resolve_props = /* @__PURE__ */ __commonJSMin(((exports) => {
	function resolveProps(tokens, { flow, indicator, next, offset, onError, parentIndent, startOnNewline }) {
		let spaceBefore = false;
		let atNewline = startOnNewline;
		let hasSpace = startOnNewline;
		let comment = "";
		let commentSep = "";
		let hasNewline = false;
		let reqSpace = false;
		let tab = null;
		let anchor = null;
		let tag = null;
		let newlineAfterProp = null;
		let comma = null;
		let found = null;
		let start = null;
		for (const token of tokens) {
			if (reqSpace) {
				if (token.type !== "space" && token.type !== "newline" && token.type !== "comma") onError(token.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
				reqSpace = false;
			}
			if (tab) {
				if (atNewline && token.type !== "comment" && token.type !== "newline") onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
				tab = null;
			}
			switch (token.type) {
				case "space":
					if (!flow && (indicator !== "doc-start" || next?.type !== "flow-collection") && token.source.includes("	")) tab = token;
					hasSpace = true;
					break;
				case "comment": {
					if (!hasSpace) onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
					const cb = token.source.substring(1) || " ";
					if (!comment) comment = cb;
					else comment += commentSep + cb;
					commentSep = "";
					atNewline = false;
					break;
				}
				case "newline":
					if (atNewline) {
						if (comment) comment += token.source;
						else if (!found || indicator !== "seq-item-ind") spaceBefore = true;
					} else commentSep += token.source;
					atNewline = true;
					hasNewline = true;
					if (anchor || tag) newlineAfterProp = token;
					hasSpace = true;
					break;
				case "anchor":
					if (anchor) onError(token, "MULTIPLE_ANCHORS", "A node can have at most one anchor");
					if (token.source.endsWith(":")) onError(token.offset + token.source.length - 1, "BAD_ALIAS", "Anchor ending in : is ambiguous", true);
					anchor = token;
					start ?? (start = token.offset);
					atNewline = false;
					hasSpace = false;
					reqSpace = true;
					break;
				case "tag":
					if (tag) onError(token, "MULTIPLE_TAGS", "A node can have at most one tag");
					tag = token;
					start ?? (start = token.offset);
					atNewline = false;
					hasSpace = false;
					reqSpace = true;
					break;
				case indicator:
					if (anchor || tag) onError(token, "BAD_PROP_ORDER", \`Anchors and tags must be after the \${token.source} indicator\`);
					if (found) onError(token, "UNEXPECTED_TOKEN", \`Unexpected \${token.source} in \${flow ?? "collection"}\`);
					found = token;
					atNewline = indicator === "seq-item-ind" || indicator === "explicit-key-ind";
					hasSpace = false;
					break;
				case "comma": if (flow) {
					if (comma) onError(token, "UNEXPECTED_TOKEN", \`Unexpected , in \${flow}\`);
					comma = token;
					atNewline = false;
					hasSpace = false;
					break;
				}
				default:
					onError(token, "UNEXPECTED_TOKEN", \`Unexpected \${token.type} token\`);
					atNewline = false;
					hasSpace = false;
			}
		}
		const last = tokens[tokens.length - 1];
		const end = last ? last.offset + last.source.length : offset;
		if (reqSpace && next && next.type !== "space" && next.type !== "newline" && next.type !== "comma" && (next.type !== "scalar" || next.source !== "")) onError(next.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
		if (tab && (atNewline && tab.indent <= parentIndent || next?.type === "block-map" || next?.type === "block-seq")) onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
		return {
			comma,
			found,
			spaceBefore,
			comment,
			hasNewline,
			anchor,
			tag,
			newlineAfterProp,
			end,
			start: start ?? end
		};
	}
	exports.resolveProps = resolveProps;
}));
// node_modules/yaml/dist/compose/util-contains-newline.js
var require_util_contains_newline = /* @__PURE__ */ __commonJSMin(((exports) => {
	function containsNewline(key) {
		if (!key) return null;
		switch (key.type) {
			case "alias":
			case "scalar":
			case "double-quoted-scalar":
			case "single-quoted-scalar":
				if (key.source.includes("\\n")) return true;
				if (key.end) {
					for (const st of key.end) if (st.type === "newline") return true;
				}
				return false;
			case "flow-collection":
				for (const it of key.items) {
					for (const st of it.start) if (st.type === "newline") return true;
					if (it.sep) {
						for (const st of it.sep) if (st.type === "newline") return true;
					}
					if (containsNewline(it.key) || containsNewline(it.value)) return true;
				}
				return false;
			default: return true;
		}
	}
	exports.containsNewline = containsNewline;
}));
// node_modules/yaml/dist/compose/util-flow-indent-check.js
var require_util_flow_indent_check = /* @__PURE__ */ __commonJSMin(((exports) => {
	var utilContainsNewline = require_util_contains_newline();
	function flowIndentCheck(indent, fc, onError) {
		if (fc?.type === "flow-collection") {
			const end = fc.end[0];
			if (end.indent === indent && (end.source === "]" || end.source === "}") && utilContainsNewline.containsNewline(fc)) onError(end, "BAD_INDENT", "Flow end indicator should be more indented than parent", true);
		}
	}
	exports.flowIndentCheck = flowIndentCheck;
}));
// node_modules/yaml/dist/compose/util-map-includes.js
var require_util_map_includes = /* @__PURE__ */ __commonJSMin(((exports) => {
	var identity = require_identity();
	function mapIncludes(ctx, items, search) {
		const { uniqueKeys } = ctx.options;
		if (uniqueKeys === false) return false;
		const isEqual = typeof uniqueKeys === "function" ? uniqueKeys : (a, b) => a === b || identity.isScalar(a) && identity.isScalar(b) && a.value === b.value;
		return items.some((pair) => isEqual(pair.key, search));
	}
	exports.mapIncludes = mapIncludes;
}));
// node_modules/yaml/dist/compose/resolve-block-map.js
var require_resolve_block_map = /* @__PURE__ */ __commonJSMin(((exports) => {
	var Pair = require_Pair();
	var YAMLMap = require_YAMLMap();
	var resolveProps = require_resolve_props();
	var utilContainsNewline = require_util_contains_newline();
	var utilFlowIndentCheck = require_util_flow_indent_check();
	var utilMapIncludes = require_util_map_includes();
	var startColMsg = "All mapping items must start at the same column";
	function resolveBlockMap({ composeNode, composeEmptyNode }, ctx, bm, onError, tag) {
		const map = new ((tag?.nodeClass) ?? YAMLMap.YAMLMap)(ctx.schema);
		if (ctx.atRoot) ctx.atRoot = false;
		let offset = bm.offset;
		let commentEnd = null;
		for (const collItem of bm.items) {
			const { start, key, sep, value } = collItem;
			const keyProps = resolveProps.resolveProps(start, {
				indicator: "explicit-key-ind",
				next: key ?? sep?.[0],
				offset,
				onError,
				parentIndent: bm.indent,
				startOnNewline: true
			});
			const implicitKey = !keyProps.found;
			if (implicitKey) {
				if (key) {
					if (key.type === "block-seq") onError(offset, "BLOCK_AS_IMPLICIT_KEY", "A block sequence may not be used as an implicit map key");
					else if ("indent" in key && key.indent !== bm.indent) onError(offset, "BAD_INDENT", startColMsg);
				}
				if (!keyProps.anchor && !keyProps.tag && !sep) {
					commentEnd = keyProps.end;
					if (keyProps.comment) {
						if (map.comment) map.comment += "\\n" + keyProps.comment;
						else map.comment = keyProps.comment;
					}
					continue;
				}
				if (keyProps.newlineAfterProp || utilContainsNewline.containsNewline(key)) onError(key ?? start[start.length - 1], "MULTILINE_IMPLICIT_KEY", "Implicit keys need to be on a single line");
			} else if (keyProps.found?.indent !== bm.indent) onError(offset, "BAD_INDENT", startColMsg);
			ctx.atKey = true;
			const keyStart = keyProps.end;
			const keyNode = key ? composeNode(ctx, key, keyProps, onError) : composeEmptyNode(ctx, keyStart, start, null, keyProps, onError);
			if (ctx.schema.compat) utilFlowIndentCheck.flowIndentCheck(bm.indent, key, onError);
			ctx.atKey = false;
			if (utilMapIncludes.mapIncludes(ctx, map.items, keyNode)) onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
			const valueProps = resolveProps.resolveProps(sep ?? [], {
				indicator: "map-value-ind",
				next: value,
				offset: keyNode.range[2],
				onError,
				parentIndent: bm.indent,
				startOnNewline: !key || key.type === "block-scalar"
			});
			offset = valueProps.end;
			if (valueProps.found) {
				if (implicitKey) {
					if (value?.type === "block-map" && !valueProps.hasNewline) onError(offset, "BLOCK_AS_IMPLICIT_KEY", "Nested mappings are not allowed in compact mappings");
					if (ctx.options.strict && keyProps.start < valueProps.found.offset - 1024) onError(keyNode.range, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit block mapping key");
				}
				const valueNode = value ? composeNode(ctx, value, valueProps, onError) : composeEmptyNode(ctx, offset, sep, null, valueProps, onError);
				if (ctx.schema.compat) utilFlowIndentCheck.flowIndentCheck(bm.indent, value, onError);
				offset = valueNode.range[2];
				const pair = new Pair.Pair(keyNode, valueNode);
				if (ctx.options.keepSourceTokens) pair.srcToken = collItem;
				map.items.push(pair);
			} else {
				if (implicitKey) onError(keyNode.range, "MISSING_CHAR", "Implicit map keys need to be followed by map values");
				if (valueProps.comment) {
					if (keyNode.comment) keyNode.comment += "\\n" + valueProps.comment;
					else keyNode.comment = valueProps.comment;
				}
				const pair = new Pair.Pair(keyNode);
				if (ctx.options.keepSourceTokens) pair.srcToken = collItem;
				map.items.push(pair);
			}
		}
		if (commentEnd && commentEnd < offset) onError(commentEnd, "IMPOSSIBLE", "Map comment with trailing content");
		map.range = [
			bm.offset,
			offset,
			commentEnd ?? offset
		];
		return map;
	}
	exports.resolveBlockMap = resolveBlockMap;
}));
// node_modules/yaml/dist/compose/resolve-block-seq.js
var require_resolve_block_seq = /* @__PURE__ */ __commonJSMin(((exports) => {
	var YAMLSeq = require_YAMLSeq();
	var resolveProps = require_resolve_props();
	var utilFlowIndentCheck = require_util_flow_indent_check();
	function resolveBlockSeq({ composeNode, composeEmptyNode }, ctx, bs, onError, tag) {
		const seq = new ((tag?.nodeClass) ?? YAMLSeq.YAMLSeq)(ctx.schema);
		if (ctx.atRoot) ctx.atRoot = false;
		if (ctx.atKey) ctx.atKey = false;
		let offset = bs.offset;
		let commentEnd = null;
		for (const { start, value } of bs.items) {
			const props = resolveProps.resolveProps(start, {
				indicator: "seq-item-ind",
				next: value,
				offset,
				onError,
				parentIndent: bs.indent,
				startOnNewline: true
			});
			if (!props.found) {
				if (props.anchor || props.tag || value) {
					if (value?.type === "block-seq") onError(props.end, "BAD_INDENT", "All sequence items must start at the same column");
					else onError(offset, "MISSING_CHAR", "Sequence item without - indicator");
				} else {
					commentEnd = props.end;
					if (props.comment) seq.comment = props.comment;
					continue;
				}
			}
			const node = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, start, null, props, onError);
			if (ctx.schema.compat) utilFlowIndentCheck.flowIndentCheck(bs.indent, value, onError);
			offset = node.range[2];
			seq.items.push(node);
		}
		seq.range = [
			bs.offset,
			offset,
			commentEnd ?? offset
		];
		return seq;
	}
	exports.resolveBlockSeq = resolveBlockSeq;
}));
// node_modules/yaml/dist/compose/resolve-end.js
var require_resolve_end = /* @__PURE__ */ __commonJSMin(((exports) => {
	function resolveEnd(end, offset, reqSpace, onError) {
		let comment = "";
		if (end) {
			let hasSpace = false;
			let sep = "";
			for (const token of end) {
				const { source, type } = token;
				switch (type) {
					case "space":
						hasSpace = true;
						break;
					case "comment": {
						if (reqSpace && !hasSpace) onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
						const cb = source.substring(1) || " ";
						if (!comment) comment = cb;
						else comment += sep + cb;
						sep = "";
						break;
					}
					case "newline":
						if (comment) sep += source;
						hasSpace = true;
						break;
					default: onError(token, "UNEXPECTED_TOKEN", \`Unexpected \${type} at node end\`);
				}
				offset += source.length;
			}
		}
		return {
			comment,
			offset
		};
	}
	exports.resolveEnd = resolveEnd;
}));
// node_modules/yaml/dist/compose/resolve-flow-collection.js
var require_resolve_flow_collection = /* @__PURE__ */ __commonJSMin(((exports) => {
	var identity = require_identity();
	var Pair = require_Pair();
	var YAMLMap = require_YAMLMap();
	var YAMLSeq = require_YAMLSeq();
	var resolveEnd = require_resolve_end();
	var resolveProps = require_resolve_props();
	var utilContainsNewline = require_util_contains_newline();
	var utilMapIncludes = require_util_map_includes();
	var blockMsg = "Block collections are not allowed within flow collections";
	var isBlock = (token) => token && (token.type === "block-map" || token.type === "block-seq");
	function resolveFlowCollection({ composeNode, composeEmptyNode }, ctx, fc, onError, tag) {
		const isMap = fc.start.source === "{";
		const fcName = isMap ? "flow map" : "flow sequence";
		const coll = new ((tag?.nodeClass) ?? (isMap ? YAMLMap.YAMLMap : YAMLSeq.YAMLSeq))(ctx.schema);
		coll.flow = true;
		const atRoot = ctx.atRoot;
		if (atRoot) ctx.atRoot = false;
		if (ctx.atKey) ctx.atKey = false;
		let offset = fc.offset + fc.start.source.length;
		for (let i = 0; i < fc.items.length; ++i) {
			const collItem = fc.items[i];
			const { start, key, sep, value } = collItem;
			const props = resolveProps.resolveProps(start, {
				flow: fcName,
				indicator: "explicit-key-ind",
				next: key ?? sep?.[0],
				offset,
				onError,
				parentIndent: fc.indent,
				startOnNewline: false
			});
			if (!props.found) {
				if (!props.anchor && !props.tag && !sep && !value) {
					if (i === 0 && props.comma) onError(props.comma, "UNEXPECTED_TOKEN", \`Unexpected , in \${fcName}\`);
					else if (i < fc.items.length - 1) onError(props.start, "UNEXPECTED_TOKEN", \`Unexpected empty item in \${fcName}\`);
					if (props.comment) {
						if (coll.comment) coll.comment += "\\n" + props.comment;
						else coll.comment = props.comment;
					}
					offset = props.end;
					continue;
				}
				if (!isMap && ctx.options.strict && utilContainsNewline.containsNewline(key)) onError(key, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
			}
			if (i === 0) {
				if (props.comma) onError(props.comma, "UNEXPECTED_TOKEN", \`Unexpected , in \${fcName}\`);
			} else {
				if (!props.comma) onError(props.start, "MISSING_CHAR", \`Missing , between \${fcName} items\`);
				if (props.comment) {
					let prevItemComment = "";
					loop: for (const st of start) switch (st.type) {
						case "comma":
						case "space": break;
						case "comment":
							prevItemComment = st.source.substring(1);
							break loop;
						default: break loop;
					}
					if (prevItemComment) {
						let prev = coll.items[coll.items.length - 1];
						if (identity.isPair(prev)) prev = prev.value ?? prev.key;
						if (prev.comment) prev.comment += "\\n" + prevItemComment;
						else prev.comment = prevItemComment;
						props.comment = props.comment.substring(prevItemComment.length + 1);
					}
				}
			}
			if (!isMap && !sep && !props.found) {
				const valueNode = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, sep, null, props, onError);
				coll.items.push(valueNode);
				offset = valueNode.range[2];
				if (isBlock(value)) onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
			} else {
				ctx.atKey = true;
				const keyStart = props.end;
				const keyNode = key ? composeNode(ctx, key, props, onError) : composeEmptyNode(ctx, keyStart, start, null, props, onError);
				if (isBlock(key)) onError(keyNode.range, "BLOCK_IN_FLOW", blockMsg);
				ctx.atKey = false;
				const valueProps = resolveProps.resolveProps(sep ?? [], {
					flow: fcName,
					indicator: "map-value-ind",
					next: value,
					offset: keyNode.range[2],
					onError,
					parentIndent: fc.indent,
					startOnNewline: false
				});
				if (valueProps.found) {
					if (!isMap && !props.found && ctx.options.strict) {
						if (sep) for (const st of sep) {
							if (st === valueProps.found) break;
							if (st.type === "newline") {
								onError(st, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
								break;
							}
						}
						if (props.start < valueProps.found.offset - 1024) onError(valueProps.found, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit flow sequence key");
					}
				} else if (value) {
					if ("source" in value && value.source?.[0] === ":") onError(value, "MISSING_CHAR", \`Missing space after : in \${fcName}\`);
					else onError(valueProps.start, "MISSING_CHAR", \`Missing , or : between \${fcName} items\`);
				}
				const valueNode = value ? composeNode(ctx, value, valueProps, onError) : valueProps.found ? composeEmptyNode(ctx, valueProps.end, sep, null, valueProps, onError) : null;
				if (valueNode) {
					if (isBlock(value)) onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
				} else if (valueProps.comment) {
					if (keyNode.comment) keyNode.comment += "\\n" + valueProps.comment;
					else keyNode.comment = valueProps.comment;
				}
				const pair = new Pair.Pair(keyNode, valueNode);
				if (ctx.options.keepSourceTokens) pair.srcToken = collItem;
				if (isMap) {
					const map = coll;
					if (utilMapIncludes.mapIncludes(ctx, map.items, keyNode)) onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
					map.items.push(pair);
				} else {
					const map = new YAMLMap.YAMLMap(ctx.schema);
					map.flow = true;
					map.items.push(pair);
					const endRange = (valueNode ?? keyNode).range;
					map.range = [
						keyNode.range[0],
						endRange[1],
						endRange[2]
					];
					coll.items.push(map);
				}
				offset = valueNode ? valueNode.range[2] : valueProps.end;
			}
		}
		const expectedEnd = isMap ? "}" : "]";
		const [ce, ...ee] = fc.end;
		let cePos = offset;
		if (ce?.source === expectedEnd) cePos = ce.offset + ce.source.length;
		else {
			const name = fcName[0].toUpperCase() + fcName.substring(1);
			const msg = atRoot ? \`\${name} must end with a \${expectedEnd}\` : \`\${name} in block collection must be sufficiently indented and end with a \${expectedEnd}\`;
			onError(offset, atRoot ? "MISSING_CHAR" : "BAD_INDENT", msg);
			if (ce && ce.source.length !== 1) ee.unshift(ce);
		}
		if (ee.length > 0) {
			const end = resolveEnd.resolveEnd(ee, cePos, ctx.options.strict, onError);
			if (end.comment) {
				if (coll.comment) coll.comment += "\\n" + end.comment;
				else coll.comment = end.comment;
			}
			coll.range = [
				fc.offset,
				cePos,
				end.offset
			];
		} else coll.range = [
			fc.offset,
			cePos,
			cePos
		];
		return coll;
	}
	exports.resolveFlowCollection = resolveFlowCollection;
}));
// node_modules/yaml/dist/compose/compose-collection.js
var require_compose_collection = /* @__PURE__ */ __commonJSMin(((exports) => {
	var identity = require_identity();
	var Scalar = require_Scalar();
	var YAMLMap = require_YAMLMap();
	var YAMLSeq = require_YAMLSeq();
	var resolveBlockMap = require_resolve_block_map();
	var resolveBlockSeq = require_resolve_block_seq();
	var resolveFlowCollection = require_resolve_flow_collection();
	function resolveCollection(CN, ctx, token, onError, tagName, tag) {
		const coll = token.type === "block-map" ? resolveBlockMap.resolveBlockMap(CN, ctx, token, onError, tag) : token.type === "block-seq" ? resolveBlockSeq.resolveBlockSeq(CN, ctx, token, onError, tag) : resolveFlowCollection.resolveFlowCollection(CN, ctx, token, onError, tag);
		const Coll = coll.constructor;
		if (tagName === "!" || tagName === Coll.tagName) {
			coll.tag = Coll.tagName;
			return coll;
		}
		if (tagName) coll.tag = tagName;
		return coll;
	}
	function composeCollection(CN, ctx, token, props, onError) {
		const tagToken = props.tag;
		const tagName = !tagToken ? null : ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg));
		if (token.type === "block-seq") {
			const { anchor, newlineAfterProp: nl } = props;
			const lastProp = anchor && tagToken ? anchor.offset > tagToken.offset ? anchor : tagToken : anchor ?? tagToken;
			if (lastProp && (!nl || nl.offset < lastProp.offset)) onError(lastProp, "MISSING_CHAR", "Missing newline after block sequence props");
		}
		const expType = token.type === "block-map" ? "map" : token.type === "block-seq" ? "seq" : token.start.source === "{" ? "map" : "seq";
		if (!tagToken || !tagName || tagName === "!" || tagName === YAMLMap.YAMLMap.tagName && expType === "map" || tagName === YAMLSeq.YAMLSeq.tagName && expType === "seq") return resolveCollection(CN, ctx, token, onError, tagName);
		let tag = ctx.schema.tags.find((t) => t.tag === tagName && t.collection === expType);
		if (!tag) {
			const kt = ctx.schema.knownTags[tagName];
			if (kt?.collection === expType) {
				ctx.schema.tags.push(Object.assign({}, kt, { default: false }));
				tag = kt;
			} else {
				if (kt) onError(tagToken, "BAD_COLLECTION_TYPE", \`\${kt.tag} used for \${expType} collection, but expects \${kt.collection ?? "scalar"}\`, true);
				else onError(tagToken, "TAG_RESOLVE_FAILED", \`Unresolved tag: \${tagName}\`, true);
				return resolveCollection(CN, ctx, token, onError, tagName);
			}
		}
		const coll = resolveCollection(CN, ctx, token, onError, tagName, tag);
		const res = tag.resolve?.(coll, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg), ctx.options) ?? coll;
		const node = identity.isNode(res) ? res : new Scalar.Scalar(res);
		node.range = coll.range;
		node.tag = tagName;
		if (tag?.format) node.format = tag.format;
		return node;
	}
	exports.composeCollection = composeCollection;
}));
// node_modules/yaml/dist/compose/resolve-block-scalar.js
var require_resolve_block_scalar = /* @__PURE__ */ __commonJSMin(((exports) => {
	var Scalar = require_Scalar();
	function resolveBlockScalar(ctx, scalar, onError) {
		const start = scalar.offset;
		const header = parseBlockScalarHeader(scalar, ctx.options.strict, onError);
		if (!header) return {
			value: "",
			type: null,
			comment: "",
			range: [
				start,
				start,
				start
			]
		};
		const type = header.mode === ">" ? Scalar.Scalar.BLOCK_FOLDED : Scalar.Scalar.BLOCK_LITERAL;
		const lines = scalar.source ? splitLines(scalar.source) : [];
		let chompStart = lines.length;
		for (let i = lines.length - 1; i >= 0; --i) {
			const content = lines[i][1];
			if (content === "" || content === "\\r") chompStart = i;
			else break;
		}
		if (chompStart === 0) {
			const value = header.chomp === "+" && lines.length > 0 ? "\\n".repeat(Math.max(1, lines.length - 1)) : "";
			let end = start + header.length;
			if (scalar.source) end += scalar.source.length;
			return {
				value,
				type,
				comment: header.comment,
				range: [
					start,
					end,
					end
				]
			};
		}
		let trimIndent = scalar.indent + header.indent;
		let offset = scalar.offset + header.length;
		let contentStart = 0;
		for (let i = 0; i < chompStart; ++i) {
			const [indent, content] = lines[i];
			if (content === "" || content === "\\r") {
				if (header.indent === 0 && indent.length > trimIndent) trimIndent = indent.length;
			} else {
				if (indent.length < trimIndent) onError(offset + indent.length, "MISSING_CHAR", "Block scalars with more-indented leading empty lines must use an explicit indentation indicator");
				if (header.indent === 0) trimIndent = indent.length;
				contentStart = i;
				if (trimIndent === 0 && !ctx.atRoot) onError(offset, "BAD_INDENT", "Block scalar values in collections must be indented");
				break;
			}
			offset += indent.length + content.length + 1;
		}
		for (let i = lines.length - 1; i >= chompStart; --i) if (lines[i][0].length > trimIndent) chompStart = i + 1;
		let value = "";
		let sep = "";
		let prevMoreIndented = false;
		for (let i = 0; i < contentStart; ++i) value += lines[i][0].slice(trimIndent) + "\\n";
		for (let i = contentStart; i < chompStart; ++i) {
			let [indent, content] = lines[i];
			offset += indent.length + content.length + 1;
			const crlf = content[content.length - 1] === "\\r";
			if (crlf) content = content.slice(0, -1);
			/* istanbul ignore if already caught in lexer */
			if (content && indent.length < trimIndent) {
				const message = \`Block scalar lines must not be less indented than their \${header.indent ? "explicit indentation indicator" : "first line"}\`;
				onError(offset - content.length - (crlf ? 2 : 1), "BAD_INDENT", message);
				indent = "";
			}
			if (type === Scalar.Scalar.BLOCK_LITERAL) {
				value += sep + indent.slice(trimIndent) + content;
				sep = "\\n";
			} else if (indent.length > trimIndent || content[0] === "	") {
				if (sep === " ") sep = "\\n";
				else if (!prevMoreIndented && sep === "\\n") sep = "\\n\\n";
				value += sep + indent.slice(trimIndent) + content;
				sep = "\\n";
				prevMoreIndented = true;
			} else if (content === "") {
				if (sep === "\\n") value += "\\n";
				else sep = "\\n";
			} else {
				value += sep + content;
				sep = " ";
				prevMoreIndented = false;
			}
		}
		switch (header.chomp) {
			case "-": break;
			case "+":
				for (let i = chompStart; i < lines.length; ++i) value += "\\n" + lines[i][0].slice(trimIndent);
				if (value[value.length - 1] !== "\\n") value += "\\n";
				break;
			default: value += "\\n";
		}
		const end = start + header.length + scalar.source.length;
		return {
			value,
			type,
			comment: header.comment,
			range: [
				start,
				end,
				end
			]
		};
	}
	function parseBlockScalarHeader({ offset, props }, strict, onError) {
		/* istanbul ignore if should not happen */
		if (props[0].type !== "block-scalar-header") {
			onError(props[0], "IMPOSSIBLE", "Block scalar header not found");
			return null;
		}
		const { source } = props[0];
		const mode = source[0];
		let indent = 0;
		let chomp = "";
		let error = -1;
		for (let i = 1; i < source.length; ++i) {
			const ch = source[i];
			if (!chomp && (ch === "-" || ch === "+")) chomp = ch;
			else {
				const n = Number(ch);
				if (!indent && n) indent = n;
				else if (error === -1) error = offset + i;
			}
		}
		if (error !== -1) onError(error, "UNEXPECTED_TOKEN", \`Block scalar header includes extra characters: \${source}\`);
		let hasSpace = false;
		let comment = "";
		let length = source.length;
		for (let i = 1; i < props.length; ++i) {
			const token = props[i];
			switch (token.type) {
				case "space": hasSpace = true;
				case "newline":
					length += token.source.length;
					break;
				case "comment":
					if (strict && !hasSpace) onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
					length += token.source.length;
					comment = token.source.substring(1);
					break;
				case "error":
					onError(token, "UNEXPECTED_TOKEN", token.message);
					length += token.source.length;
					break;
				/* istanbul ignore next should not happen */
				default: {
					onError(token, "UNEXPECTED_TOKEN", \`Unexpected token in block scalar header: \${token.type}\`);
					const ts = token.source;
					if (ts && typeof ts === "string") length += ts.length;
				}
			}
		}
		return {
			mode,
			indent,
			chomp,
			comment,
			length
		};
	}
	/** @returns Array of lines split up as \`[indent, content]\` */
	function splitLines(source) {
		const split = source.split(/\\n( *)/);
		const first = split[0];
		const m = first.match(/^( *)/);
		const lines = [m?.[1] ? [m[1], first.slice(m[1].length)] : ["", first]];
		for (let i = 1; i < split.length; i += 2) lines.push([split[i], split[i + 1]]);
		return lines;
	}
	exports.resolveBlockScalar = resolveBlockScalar;
}));
// node_modules/yaml/dist/compose/resolve-flow-scalar.js
var require_resolve_flow_scalar = /* @__PURE__ */ __commonJSMin(((exports) => {
	var Scalar = require_Scalar();
	var resolveEnd = require_resolve_end();
	function resolveFlowScalar(scalar, strict, onError) {
		const { offset, type, source, end } = scalar;
		let _type;
		let value;
		const _onError = (rel, code, msg) => onError(offset + rel, code, msg);
		switch (type) {
			case "scalar":
				_type = Scalar.Scalar.PLAIN;
				value = plainValue(source, _onError);
				break;
			case "single-quoted-scalar":
				_type = Scalar.Scalar.QUOTE_SINGLE;
				value = singleQuotedValue(source, _onError);
				break;
			case "double-quoted-scalar":
				_type = Scalar.Scalar.QUOTE_DOUBLE;
				value = doubleQuotedValue(source, _onError);
				break;
			/* istanbul ignore next should not happen */
			default:
				onError(scalar, "UNEXPECTED_TOKEN", \`Expected a flow scalar value, but found: \${type}\`);
				return {
					value: "",
					type: null,
					comment: "",
					range: [
						offset,
						offset + source.length,
						offset + source.length
					]
				};
		}
		const valueEnd = offset + source.length;
		const re = resolveEnd.resolveEnd(end, valueEnd, strict, onError);
		return {
			value,
			type: _type,
			comment: re.comment,
			range: [
				offset,
				valueEnd,
				re.offset
			]
		};
	}
	function plainValue(source, onError) {
		let badChar = "";
		switch (source[0]) {
			/* istanbul ignore next should not happen */
			case "	":
				badChar = "a tab character";
				break;
			case ",":
				badChar = "flow indicator character ,";
				break;
			case "%":
				badChar = "directive indicator character %";
				break;
			case "|":
			case ">":
				badChar = \`block scalar indicator \${source[0]}\`;
				break;
			case "@":
			case "\`": badChar = \`reserved character \${source[0]}\`;
		}
		if (badChar) onError(0, "BAD_SCALAR_START", \`Plain value cannot start with \${badChar}\`);
		return unfoldLines(source);
	}
	function singleQuotedValue(source, onError) {
		if (source[source.length - 1] !== "'" || source.length === 1) onError(source.length, "MISSING_CHAR", "Missing closing 'quote");
		return unfoldLines(source.slice(1, -1)).replace(/''/g, "'");
	}
	function unfoldLines(source) {
		const line = /(.*?)\\r?\\n/sy;
		let match = line.exec(source);
		if (!match) return source;
		/**
		* The negative lookbehinds in these RegExps are to
		* prevent causing a polynomial search time in certain cases.
		*
		* The try-catch is for Safari < 16.4 and other old browsers:
		* https://caniuse.com/js-regexp-lookbehind
		*/
		let trimEnd, trimBoth;
		try {
			trimEnd = /* @__PURE__ */ new RegExp("(?<![ 	])[ 	]+$");
			trimBoth = /* @__PURE__ */ new RegExp("^[ 	]+|(?<![ 	])[ 	]+$", "g");
		} catch {
			trimEnd = /[ \\t]+$/;
			trimBoth = /^[ \\t]+|[ \\t]+$/g;
		}
		let res = match[1].replace(trimEnd, "");
		let sep = " ";
		let pos = line.lastIndex;
		while (match = line.exec(source)) {
			const lm = match[1].replace(trimBoth, "");
			if (lm === "") {
				if (sep === "\\n") res += sep;
				else sep = "\\n";
			} else {
				res += sep + lm;
				sep = " ";
			}
			pos = line.lastIndex;
		}
		const last = /[ \\t]*(.*)/sy;
		last.lastIndex = pos;
		match = last.exec(source);
		return res + sep + (match?.[1] ?? "");
	}
	function doubleQuotedValue(source, onError) {
		let res = "";
		for (let i = 1; i < source.length - 1; ++i) {
			const ch = source[i];
			if (ch === "\\r" && source[i + 1] === "\\n") continue;
			if (ch === "\\n") {
				const { fold, offset } = foldNewline(source, i);
				res += fold;
				i = offset;
			} else if (ch === "\\\\") {
				let next = source[++i];
				const cc = escapeCodes[next];
				if (cc) res += cc;
				else if (next === "\\n") {
					next = source[i + 1];
					while (next === " " || next === "	") next = source[++i + 1];
				} else if (next === "\\r" && source[i + 1] === "\\n") {
					next = source[++i + 1];
					while (next === " " || next === "	") next = source[++i + 1];
				} else if (next === "x" || next === "u" || next === "U") {
					const length = next === "x" ? 2 : next === "u" ? 4 : 8;
					res += parseCharCode(source, i + 1, length, onError);
					i += length;
				} else {
					const raw = source.substr(i - 1, 2);
					onError(i - 1, "BAD_DQ_ESCAPE", \`Invalid escape sequence \${raw}\`);
					res += raw;
				}
			} else if (ch === " " || ch === "	") {
				const wsStart = i;
				let next = source[i + 1];
				while (next === " " || next === "	") next = source[++i + 1];
				if (next !== "\\n" && !(next === "\\r" && source[i + 2] === "\\n")) res += i > wsStart ? source.slice(wsStart, i + 1) : ch;
			} else res += ch;
		}
		if (source[source.length - 1] !== "\\"" || source.length === 1) onError(source.length, "MISSING_CHAR", "Missing closing \\"quote");
		return res;
	}
	/**
	* Fold a single newline into a space, multiple newlines to N - 1 newlines.
	* Presumes \`source[offset] === '\\n'\`
	*/
	function foldNewline(source, offset) {
		let fold = "";
		let ch = source[offset + 1];
		while (ch === " " || ch === "	" || ch === "\\n" || ch === "\\r") {
			if (ch === "\\r" && source[offset + 2] !== "\\n") break;
			if (ch === "\\n") fold += "\\n";
			offset += 1;
			ch = source[offset + 1];
		}
		if (!fold) fold = " ";
		return {
			fold,
			offset
		};
	}
	var escapeCodes = {
		"0": "\\0",
		a: "\\x07",
		b: "\\b",
		e: "\\x1B",
		f: "\\f",
		n: "\\n",
		r: "\\r",
		t: "	",
		v: "\\v",
		N: "",
		_: "\\xA0",
		L: "\\u2028",
		P: "\\u2029",
		" ": " ",
		"\\"": "\\"",
		"/": "/",
		"\\\\": "\\\\",
		"	": "	"
	};
	function parseCharCode(source, offset, length, onError) {
		const cc = source.substr(offset, length);
		const code = cc.length === length && /^[0-9a-fA-F]+$/.test(cc) ? parseInt(cc, 16) : NaN;
		try {
			return String.fromCodePoint(code);
		} catch {
			const raw = source.substr(offset - 2, length + 2);
			onError(offset - 2, "BAD_DQ_ESCAPE", \`Invalid escape sequence \${raw}\`);
			return raw;
		}
	}
	exports.resolveFlowScalar = resolveFlowScalar;
}));
// node_modules/yaml/dist/compose/compose-scalar.js
var require_compose_scalar = /* @__PURE__ */ __commonJSMin(((exports) => {
	var identity = require_identity();
	var Scalar = require_Scalar();
	var resolveBlockScalar = require_resolve_block_scalar();
	var resolveFlowScalar = require_resolve_flow_scalar();
	function composeScalar(ctx, token, tagToken, onError) {
		const { value, type, comment, range } = token.type === "block-scalar" ? resolveBlockScalar.resolveBlockScalar(ctx, token, onError) : resolveFlowScalar.resolveFlowScalar(token, ctx.options.strict, onError);
		const tagName = tagToken ? ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg)) : null;
		let tag;
		if (ctx.options.stringKeys && ctx.atKey) tag = ctx.schema[identity.SCALAR];
		else if (tagName) tag = findScalarTagByName(ctx.schema, value, tagName, tagToken, onError);
		else if (token.type === "scalar") tag = findScalarTagByTest(ctx, value, token, onError);
		else tag = ctx.schema[identity.SCALAR];
		let scalar;
		try {
			const res = tag.resolve(value, (msg) => onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg), ctx.options);
			scalar = identity.isScalar(res) ? res : new Scalar.Scalar(res);
		} catch (error) {
			const msg = error instanceof Error ? error.message : String(error);
			onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg);
			scalar = new Scalar.Scalar(value);
		}
		scalar.range = range;
		scalar.source = value;
		if (type) scalar.type = type;
		if (tagName) scalar.tag = tagName;
		if (tag.format) scalar.format = tag.format;
		if (comment) scalar.comment = comment;
		return scalar;
	}
	function findScalarTagByName(schema, value, tagName, tagToken, onError) {
		if (tagName === "!") return schema[identity.SCALAR];
		const matchWithTest = [];
		for (const tag of schema.tags) if (!tag.collection && tag.tag === tagName) {
			if (tag.default && tag.test) matchWithTest.push(tag);
			else return tag;
		}
		for (const tag of matchWithTest) if (tag.test?.test(value)) return tag;
		const kt = schema.knownTags[tagName];
		if (kt && !kt.collection) {
			schema.tags.push(Object.assign({}, kt, {
				default: false,
				test: void 0
			}));
			return kt;
		}
		onError(tagToken, "TAG_RESOLVE_FAILED", \`Unresolved tag: \${tagName}\`, tagName !== "tag:yaml.org,2002:str");
		return schema[identity.SCALAR];
	}
	function findScalarTagByTest({ atKey, directives, schema }, value, token, onError) {
		const tag = schema.tags.find((tag) => (tag.default === true || atKey && tag.default === "key") && tag.test?.test(value)) || schema[identity.SCALAR];
		if (schema.compat) {
			const compat = schema.compat.find((tag) => tag.default && tag.test?.test(value)) ?? schema[identity.SCALAR];
			if (tag.tag !== compat.tag) onError(token, "TAG_RESOLVE_FAILED", \`Value may be parsed as either \${directives.tagString(tag.tag)} or \${directives.tagString(compat.tag)}\`, true);
		}
		return tag;
	}
	exports.composeScalar = composeScalar;
}));
// node_modules/yaml/dist/compose/util-empty-scalar-position.js
var require_util_empty_scalar_position = /* @__PURE__ */ __commonJSMin(((exports) => {
	function emptyScalarPosition(offset, before, pos) {
		if (before) {
			pos ?? (pos = before.length);
			for (let i = pos - 1; i >= 0; --i) {
				let st = before[i];
				switch (st.type) {
					case "space":
					case "comment":
					case "newline":
						offset -= st.source.length;
						continue;
				}
				st = before[++i];
				while (st?.type === "space") {
					offset += st.source.length;
					st = before[++i];
				}
				break;
			}
		}
		return offset;
	}
	exports.emptyScalarPosition = emptyScalarPosition;
}));
// node_modules/yaml/dist/compose/compose-node.js
var require_compose_node = /* @__PURE__ */ __commonJSMin(((exports) => {
	var Alias = require_Alias();
	var identity = require_identity();
	var composeCollection = require_compose_collection();
	var composeScalar = require_compose_scalar();
	var resolveEnd = require_resolve_end();
	var utilEmptyScalarPosition = require_util_empty_scalar_position();
	var CN = {
		composeNode,
		composeEmptyNode
	};
	function composeNode(ctx, token, props, onError) {
		const atKey = ctx.atKey;
		const { spaceBefore, comment, anchor, tag } = props;
		let node;
		let isSrcToken = true;
		switch (token.type) {
			case "alias":
				node = composeAlias(ctx, token, onError);
				if (anchor || tag) onError(token, "ALIAS_PROPS", "An alias node must not specify any properties");
				break;
			case "scalar":
			case "single-quoted-scalar":
			case "double-quoted-scalar":
			case "block-scalar":
				node = composeScalar.composeScalar(ctx, token, tag, onError);
				if (anchor) node.anchor = anchor.source.substring(1);
				break;
			case "block-map":
			case "block-seq":
			case "flow-collection":
				try {
					node = composeCollection.composeCollection(CN, ctx, token, props, onError);
					if (anchor) node.anchor = anchor.source.substring(1);
				} catch (error) {
					onError(token, "RESOURCE_EXHAUSTION", error instanceof Error ? error.message : String(error));
				}
				break;
			default:
				onError(token, "UNEXPECTED_TOKEN", token.type === "error" ? token.message : \`Unsupported token (type: \${token.type})\`);
				isSrcToken = false;
		}
		node ?? (node = composeEmptyNode(ctx, token.offset, void 0, null, props, onError));
		if (anchor && node.anchor === "") onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
		if (atKey && ctx.options.stringKeys && (!identity.isScalar(node) || typeof node.value !== "string" || node.tag && node.tag !== "tag:yaml.org,2002:str")) onError(tag ?? token, "NON_STRING_KEY", "With stringKeys, all keys must be strings");
		if (spaceBefore) node.spaceBefore = true;
		if (comment) {
			if (token.type === "scalar" && token.source === "") node.comment = comment;
			else node.commentBefore = comment;
		}
		if (ctx.options.keepSourceTokens && isSrcToken) node.srcToken = token;
		return node;
	}
	function composeEmptyNode(ctx, offset, before, pos, { spaceBefore, comment, anchor, tag, end }, onError) {
		const token = {
			type: "scalar",
			offset: utilEmptyScalarPosition.emptyScalarPosition(offset, before, pos),
			indent: -1,
			source: ""
		};
		const node = composeScalar.composeScalar(ctx, token, tag, onError);
		if (anchor) {
			node.anchor = anchor.source.substring(1);
			if (node.anchor === "") onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
		}
		if (spaceBefore) node.spaceBefore = true;
		if (comment) {
			node.comment = comment;
			node.range[2] = end;
		}
		return node;
	}
	function composeAlias({ options }, { offset, source, end }, onError) {
		const alias = new Alias.Alias(source.substring(1));
		if (alias.source === "") onError(offset, "BAD_ALIAS", "Alias cannot be an empty string");
		if (alias.source.endsWith(":")) onError(offset + source.length - 1, "BAD_ALIAS", "Alias ending in : is ambiguous", true);
		const valueEnd = offset + source.length;
		const re = resolveEnd.resolveEnd(end, valueEnd, options.strict, onError);
		alias.range = [
			offset,
			valueEnd,
			re.offset
		];
		if (re.comment) alias.comment = re.comment;
		return alias;
	}
	exports.composeEmptyNode = composeEmptyNode;
	exports.composeNode = composeNode;
}));
// node_modules/yaml/dist/compose/compose-doc.js
var require_compose_doc = /* @__PURE__ */ __commonJSMin(((exports) => {
	var Document = require_Document();
	var composeNode = require_compose_node();
	var resolveEnd = require_resolve_end();
	var resolveProps = require_resolve_props();
	function composeDoc(options, directives, { offset, start, value, end }, onError) {
		const opts = Object.assign({ _directives: directives }, options);
		const doc = new Document.Document(void 0, opts);
		const ctx = {
			atKey: false,
			atRoot: true,
			directives: doc.directives,
			options: doc.options,
			schema: doc.schema
		};
		const props = resolveProps.resolveProps(start, {
			indicator: "doc-start",
			next: value ?? end?.[0],
			offset,
			onError,
			parentIndent: 0,
			startOnNewline: true
		});
		if (props.found) {
			doc.directives.docStart = true;
			if (value && (value.type === "block-map" || value.type === "block-seq") && !props.hasNewline) onError(props.end, "MISSING_CHAR", "Block collection cannot start on same line with directives-end marker");
		}
		doc.contents = value ? composeNode.composeNode(ctx, value, props, onError) : composeNode.composeEmptyNode(ctx, props.end, start, null, props, onError);
		const contentEnd = doc.contents.range[2];
		const re = resolveEnd.resolveEnd(end, contentEnd, false, onError);
		if (re.comment) doc.comment = re.comment;
		doc.range = [
			offset,
			contentEnd,
			re.offset
		];
		return doc;
	}
	exports.composeDoc = composeDoc;
}));
// node_modules/yaml/dist/compose/composer.js
var require_composer = /* @__PURE__ */ __commonJSMin(((exports) => {
	var node_process = __require("process");
	var directives = require_directives();
	var Document = require_Document();
	var errors = require_errors();
	var identity = require_identity();
	var composeDoc = require_compose_doc();
	var resolveEnd = require_resolve_end();
	function getErrorPos(src) {
		if (typeof src === "number") return [src, src + 1];
		if (Array.isArray(src)) return src.length === 2 ? src : [src[0], src[1]];
		const { offset, source } = src;
		return [offset, offset + (typeof source === "string" ? source.length : 1)];
	}
	function parsePrelude(prelude) {
		let comment = "";
		let atComment = false;
		let afterEmptyLine = false;
		for (let i = 0; i < prelude.length; ++i) {
			const source = prelude[i];
			switch (source[0]) {
				case "#":
					comment += (comment === "" ? "" : afterEmptyLine ? "\\n\\n" : "\\n") + (source.substring(1) || " ");
					atComment = true;
					afterEmptyLine = false;
					break;
				case "%":
					if (prelude[i + 1]?.[0] !== "#") i += 1;
					atComment = false;
					break;
				default:
					if (!atComment) afterEmptyLine = true;
					atComment = false;
			}
		}
		return {
			comment,
			afterEmptyLine
		};
	}
	/**
	* Compose a stream of CST nodes into a stream of YAML Documents.
	*
	* \`\`\`ts
	* import { Composer, Parser } from 'yaml'
	*
	* const src: string = ...
	* const tokens = new Parser().parse(src)
	* const docs = new Composer().compose(tokens)
	* \`\`\`
	*/
	var Composer = class {
		constructor(options = {}) {
			this.doc = null;
			this.atDirectives = false;
			this.prelude = [];
			this.errors = [];
			this.warnings = [];
			this.onError = (source, code, message, warning) => {
				const pos = getErrorPos(source);
				if (warning) this.warnings.push(new errors.YAMLWarning(pos, code, message));
				else this.errors.push(new errors.YAMLParseError(pos, code, message));
			};
			this.directives = new directives.Directives({ version: options.version || "1.2" });
			this.options = options;
		}
		decorate(doc, afterDoc) {
			const { comment, afterEmptyLine } = parsePrelude(this.prelude);
			if (comment) {
				const dc = doc.contents;
				if (afterDoc) doc.comment = doc.comment ? \`\${doc.comment}\\n\${comment}\` : comment;
				else if (afterEmptyLine || doc.directives.docStart || !dc) doc.commentBefore = comment;
				else if (identity.isCollection(dc) && !dc.flow && dc.items.length > 0) {
					let it = dc.items[0];
					if (identity.isPair(it)) it = it.key;
					const cb = it.commentBefore;
					it.commentBefore = cb ? \`\${comment}\\n\${cb}\` : comment;
				} else {
					const cb = dc.commentBefore;
					dc.commentBefore = cb ? \`\${comment}\\n\${cb}\` : comment;
				}
			}
			if (afterDoc) {
				for (let i = 0; i < this.errors.length; ++i) doc.errors.push(this.errors[i]);
				for (let i = 0; i < this.warnings.length; ++i) doc.warnings.push(this.warnings[i]);
			} else {
				doc.errors = this.errors;
				doc.warnings = this.warnings;
			}
			this.prelude = [];
			this.errors = [];
			this.warnings = [];
		}
		/**
		* Current stream status information.
		*
		* Mostly useful at the end of input for an empty stream.
		*/
		streamInfo() {
			return {
				comment: parsePrelude(this.prelude).comment,
				directives: this.directives,
				errors: this.errors,
				warnings: this.warnings
			};
		}
		/**
		* Compose tokens into documents.
		*
		* @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
		* @param endOffset - Should be set if \`forceDoc\` is also set, to set the document range end and to indicate errors correctly.
		*/
		*compose(tokens, forceDoc = false, endOffset = -1) {
			for (const token of tokens) yield* this.next(token);
			yield* this.end(forceDoc, endOffset);
		}
		/** Advance the composer by one CST token. */
		*next(token) {
			if (node_process.env.LOG_STREAM) console.dir(token, { depth: null });
			switch (token.type) {
				case "directive":
					this.directives.add(token.source, (offset, message, warning) => {
						const pos = getErrorPos(token);
						pos[0] += offset;
						this.onError(pos, "BAD_DIRECTIVE", message, warning);
					});
					this.prelude.push(token.source);
					this.atDirectives = true;
					break;
				case "document": {
					const doc = composeDoc.composeDoc(this.options, this.directives, token, this.onError);
					if (this.atDirectives && !doc.directives.docStart) this.onError(token, "MISSING_CHAR", "Missing directives-end/doc-start indicator line");
					this.decorate(doc, false);
					if (this.doc) yield this.doc;
					this.doc = doc;
					this.atDirectives = false;
					break;
				}
				case "byte-order-mark":
				case "space": break;
				case "comment":
				case "newline":
					this.prelude.push(token.source);
					break;
				case "error": {
					const msg = token.source ? \`\${token.message}: \${JSON.stringify(token.source)}\` : token.message;
					const error = new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg);
					if (this.atDirectives || !this.doc) this.errors.push(error);
					else this.doc.errors.push(error);
					break;
				}
				case "doc-end": {
					if (!this.doc) {
						this.errors.push(new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", "Unexpected doc-end without preceding document"));
						break;
					}
					this.doc.directives.docEnd = true;
					const end = resolveEnd.resolveEnd(token.end, token.offset + token.source.length, this.doc.options.strict, this.onError);
					this.decorate(this.doc, true);
					if (end.comment) {
						const dc = this.doc.comment;
						this.doc.comment = dc ? \`\${dc}\\n\${end.comment}\` : end.comment;
					}
					this.doc.range[2] = end.offset;
					break;
				}
				default: this.errors.push(new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", \`Unsupported token \${token.type}\`));
			}
		}
		/**
		* Call at end of input to yield any remaining document.
		*
		* @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
		* @param endOffset - Should be set if \`forceDoc\` is also set, to set the document range end and to indicate errors correctly.
		*/
		*end(forceDoc = false, endOffset = -1) {
			if (this.doc) {
				this.decorate(this.doc, true);
				yield this.doc;
				this.doc = null;
			} else if (forceDoc) {
				const opts = Object.assign({ _directives: this.directives }, this.options);
				const doc = new Document.Document(void 0, opts);
				if (this.atDirectives) this.onError(endOffset, "MISSING_CHAR", "Missing directives-end indicator line");
				doc.range = [
					0,
					endOffset,
					endOffset
				];
				this.decorate(doc, false);
				yield doc;
			}
		}
	};
	exports.Composer = Composer;
}));
// node_modules/yaml/dist/parse/cst-scalar.js
var require_cst_scalar = /* @__PURE__ */ __commonJSMin(((exports) => {
	var resolveBlockScalar = require_resolve_block_scalar();
	var resolveFlowScalar = require_resolve_flow_scalar();
	var errors = require_errors();
	var stringifyString = require_stringifyString();
	function resolveAsScalar(token, strict = true, onError) {
		if (token) {
			const _onError = (pos, code, message) => {
				const offset = typeof pos === "number" ? pos : Array.isArray(pos) ? pos[0] : pos.offset;
				if (onError) onError(offset, code, message);
				else throw new errors.YAMLParseError([offset, offset + 1], code, message);
			};
			switch (token.type) {
				case "scalar":
				case "single-quoted-scalar":
				case "double-quoted-scalar": return resolveFlowScalar.resolveFlowScalar(token, strict, _onError);
				case "block-scalar": return resolveBlockScalar.resolveBlockScalar({ options: { strict } }, token, _onError);
			}
		}
		return null;
	}
	/**
	* Create a new scalar token with \`value\`
	*
	* Values that represent an actual string but may be parsed as a different type should use a \`type\` other than \`'PLAIN'\`,
	* as this function does not support any schema operations and won't check for such conflicts.
	*
	* @param value The string representation of the value, which will have its content properly indented.
	* @param context.end Comments and whitespace after the end of the value, or after the block scalar header. If undefined, a newline will be added.
	* @param context.implicitKey Being within an implicit key may affect the resolved type of the token's value.
	* @param context.indent The indent level of the token.
	* @param context.inFlow Is this scalar within a flow collection? This may affect the resolved type of the token's value.
	* @param context.offset The offset position of the token.
	* @param context.type The preferred type of the scalar token. If undefined, the previous type of the \`token\` will be used, defaulting to \`'PLAIN'\`.
	*/
	function createScalarToken(value, context) {
		const { implicitKey = false, indent, inFlow = false, offset = -1, type = "PLAIN" } = context;
		const source = stringifyString.stringifyString({
			type,
			value
		}, {
			implicitKey,
			indent: indent > 0 ? " ".repeat(indent) : "",
			inFlow,
			options: {
				blockQuote: true,
				lineWidth: -1
			}
		});
		const end = context.end ?? [{
			type: "newline",
			offset: -1,
			indent,
			source: "\\n"
		}];
		switch (source[0]) {
			case "|":
			case ">": {
				const he = source.indexOf("\\n");
				const head = source.substring(0, he);
				const body = source.substring(he + 1) + "\\n";
				const props = [{
					type: "block-scalar-header",
					offset,
					indent,
					source: head
				}];
				if (!addEndtoBlockProps(props, end)) props.push({
					type: "newline",
					offset: -1,
					indent,
					source: "\\n"
				});
				return {
					type: "block-scalar",
					offset,
					indent,
					props,
					source: body
				};
			}
			case "\\"": return {
				type: "double-quoted-scalar",
				offset,
				indent,
				source,
				end
			};
			case "'": return {
				type: "single-quoted-scalar",
				offset,
				indent,
				source,
				end
			};
			default: return {
				type: "scalar",
				offset,
				indent,
				source,
				end
			};
		}
	}
	/**
	* Set the value of \`token\` to the given string \`value\`, overwriting any previous contents and type that it may have.
	*
	* Best efforts are made to retain any comments previously associated with the \`token\`,
	* though all contents within a collection's \`items\` will be overwritten.
	*
	* Values that represent an actual string but may be parsed as a different type should use a \`type\` other than \`'PLAIN'\`,
	* as this function does not support any schema operations and won't check for such conflicts.
	*
	* @param token Any token. If it does not include an \`indent\` value, the value will be stringified as if it were an implicit key.
	* @param value The string representation of the value, which will have its content properly indented.
	* @param context.afterKey In most cases, values after a key should have an additional level of indentation.
	* @param context.implicitKey Being within an implicit key may affect the resolved type of the token's value.
	* @param context.inFlow Being within a flow collection may affect the resolved type of the token's value.
	* @param context.type The preferred type of the scalar token. If undefined, the previous type of the \`token\` will be used, defaulting to \`'PLAIN'\`.
	*/
	function setScalarValue(token, value, context = {}) {
		let { afterKey = false, implicitKey = false, inFlow = false, type } = context;
		let indent = "indent" in token ? token.indent : null;
		if (afterKey && typeof indent === "number") indent += 2;
		if (!type) switch (token.type) {
			case "single-quoted-scalar":
				type = "QUOTE_SINGLE";
				break;
			case "double-quoted-scalar":
				type = "QUOTE_DOUBLE";
				break;
			case "block-scalar": {
				const header = token.props[0];
				if (header.type !== "block-scalar-header") throw new Error("Invalid block scalar header");
				type = header.source[0] === ">" ? "BLOCK_FOLDED" : "BLOCK_LITERAL";
				break;
			}
			default: type = "PLAIN";
		}
		const source = stringifyString.stringifyString({
			type,
			value
		}, {
			implicitKey: implicitKey || indent === null,
			indent: indent !== null && indent > 0 ? " ".repeat(indent) : "",
			inFlow,
			options: {
				blockQuote: true,
				lineWidth: -1
			}
		});
		switch (source[0]) {
			case "|":
			case ">":
				setBlockScalarValue(token, source);
				break;
			case "\\"":
				setFlowScalarValue(token, source, "double-quoted-scalar");
				break;
			case "'":
				setFlowScalarValue(token, source, "single-quoted-scalar");
				break;
			default: setFlowScalarValue(token, source, "scalar");
		}
	}
	function setBlockScalarValue(token, source) {
		const he = source.indexOf("\\n");
		const head = source.substring(0, he);
		const body = source.substring(he + 1) + "\\n";
		if (token.type === "block-scalar") {
			const header = token.props[0];
			if (header.type !== "block-scalar-header") throw new Error("Invalid block scalar header");
			header.source = head;
			token.source = body;
		} else {
			const { offset } = token;
			const indent = "indent" in token ? token.indent : -1;
			const props = [{
				type: "block-scalar-header",
				offset,
				indent,
				source: head
			}];
			if (!addEndtoBlockProps(props, "end" in token ? token.end : void 0)) props.push({
				type: "newline",
				offset: -1,
				indent,
				source: "\\n"
			});
			for (const key of Object.keys(token)) if (key !== "type" && key !== "offset") delete token[key];
			Object.assign(token, {
				type: "block-scalar",
				indent,
				props,
				source: body
			});
		}
	}
	/** @returns \`true\` if last token is a newline */
	function addEndtoBlockProps(props, end) {
		if (end) for (const st of end) switch (st.type) {
			case "space":
			case "comment":
				props.push(st);
				break;
			case "newline":
				props.push(st);
				return true;
		}
		return false;
	}
	function setFlowScalarValue(token, source, type) {
		switch (token.type) {
			case "scalar":
			case "double-quoted-scalar":
			case "single-quoted-scalar":
				token.type = type;
				token.source = source;
				break;
			case "block-scalar": {
				const end = token.props.slice(1);
				let oa = source.length;
				if (token.props[0].type === "block-scalar-header") oa -= token.props[0].source.length;
				for (const tok of end) tok.offset += oa;
				delete token.props;
				Object.assign(token, {
					type,
					source,
					end
				});
				break;
			}
			case "block-map":
			case "block-seq": {
				const nl = {
					type: "newline",
					offset: token.offset + source.length,
					indent: token.indent,
					source: "\\n"
				};
				delete token.items;
				Object.assign(token, {
					type,
					source,
					end: [nl]
				});
				break;
			}
			default: {
				const indent = "indent" in token ? token.indent : -1;
				const end = "end" in token && Array.isArray(token.end) ? token.end.filter((st) => st.type === "space" || st.type === "comment" || st.type === "newline") : [];
				for (const key of Object.keys(token)) if (key !== "type" && key !== "offset") delete token[key];
				Object.assign(token, {
					type,
					indent,
					source,
					end
				});
			}
		}
	}
	exports.createScalarToken = createScalarToken;
	exports.resolveAsScalar = resolveAsScalar;
	exports.setScalarValue = setScalarValue;
}));
// node_modules/yaml/dist/parse/cst-stringify.js
var require_cst_stringify = /* @__PURE__ */ __commonJSMin(((exports) => {
	/**
	* Stringify a CST document, token, or collection item
	*
	* Fair warning: This applies no validation whatsoever, and
	* simply concatenates the sources in their logical order.
	*/
	var stringify = (cst) => "type" in cst ? stringifyToken(cst) : stringifyItem(cst);
	function stringifyToken(token) {
		switch (token.type) {
			case "block-scalar": {
				let res = "";
				for (const tok of token.props) res += stringifyToken(tok);
				return res + token.source;
			}
			case "block-map":
			case "block-seq": {
				let res = "";
				for (const item of token.items) res += stringifyItem(item);
				return res;
			}
			case "flow-collection": {
				let res = token.start.source;
				for (const item of token.items) res += stringifyItem(item);
				for (const st of token.end) res += st.source;
				return res;
			}
			case "document": {
				let res = stringifyItem(token);
				if (token.end) for (const st of token.end) res += st.source;
				return res;
			}
			default: {
				let res = token.source;
				if ("end" in token && token.end) for (const st of token.end) res += st.source;
				return res;
			}
		}
	}
	function stringifyItem({ start, key, sep, value }) {
		let res = "";
		for (const st of start) res += st.source;
		if (key) res += stringifyToken(key);
		if (sep) for (const st of sep) res += st.source;
		if (value) res += stringifyToken(value);
		return res;
	}
	exports.stringify = stringify;
}));
// node_modules/yaml/dist/parse/cst-visit.js
var require_cst_visit = /* @__PURE__ */ __commonJSMin(((exports) => {
	var BREAK = Symbol("break visit");
	var SKIP = Symbol("skip children");
	var REMOVE = Symbol("remove item");
	/**
	* Apply a visitor to a CST document or item.
	*
	* Walks through the tree (depth-first) starting from the root, calling a
	* \`visitor\` function with two arguments when entering each item:
	*   - \`item\`: The current item, which included the following members:
	*     - \`start: SourceToken[]\` – Source tokens before the key or value,
	*       possibly including its anchor or tag.
	*     - \`key?: Token | null\` – Set for pair values. May then be \`null\`, if
	*       the key before the \`:\` separator is empty.
	*     - \`sep?: SourceToken[]\` – Source tokens between the key and the value,
	*       which should include the \`:\` map value indicator if \`value\` is set.
	*     - \`value?: Token\` – The value of a sequence item, or of a map pair.
	*   - \`path\`: The steps from the root to the current node, as an array of
	*     \`['key' | 'value', number]\` tuples.
	*
	* The return value of the visitor may be used to control the traversal:
	*   - \`undefined\` (default): Do nothing and continue
	*   - \`visit.SKIP\`: Do not visit the children of this token, continue with
	*      next sibling
	*   - \`visit.BREAK\`: Terminate traversal completely
	*   - \`visit.REMOVE\`: Remove the current item, then continue with the next one
	*   - \`number\`: Set the index of the next step. This is useful especially if
	*     the index of the current token has changed.
	*   - \`function\`: Define the next visitor for this item. After the original
	*     visitor is called on item entry, next visitors are called after handling
	*     a non-empty \`key\` and when exiting the item.
	*/
	function visit(cst, visitor) {
		if ("type" in cst && cst.type === "document") cst = {
			start: cst.start,
			value: cst.value
		};
		_visit(Object.freeze([]), cst, visitor);
	}
	/** Terminate visit traversal completely */
	visit.BREAK = BREAK;
	/** Do not visit the children of the current item */
	visit.SKIP = SKIP;
	/** Remove the current item */
	visit.REMOVE = REMOVE;
	/** Find the item at \`path\` from \`cst\` as the root */
	visit.itemAtPath = (cst, path) => {
		let item = cst;
		for (const [field, index] of path) {
			const tok = item?.[field];
			if (tok && "items" in tok) item = tok.items[index];
			else return void 0;
		}
		return item;
	};
	/**
	* Get the immediate parent collection of the item at \`path\` from \`cst\` as the root.
	*
	* Throws an error if the collection is not found, which should never happen if the item itself exists.
	*/
	visit.parentCollection = (cst, path) => {
		const parent = visit.itemAtPath(cst, path.slice(0, -1));
		const field = path[path.length - 1][0];
		const coll = parent?.[field];
		if (coll && "items" in coll) return coll;
		throw new Error("Parent collection not found");
	};
	function _visit(path, item, visitor) {
		let ctrl = visitor(item, path);
		if (typeof ctrl === "symbol") return ctrl;
		for (const field of ["key", "value"]) {
			const token = item[field];
			if (token && "items" in token) {
				for (let i = 0; i < token.items.length; ++i) {
					const ci = _visit(Object.freeze(path.concat([[field, i]])), token.items[i], visitor);
					if (typeof ci === "number") i = ci - 1;
					else if (ci === BREAK) return BREAK;
					else if (ci === REMOVE) {
						token.items.splice(i, 1);
						i -= 1;
					}
				}
				if (typeof ctrl === "function" && field === "key") ctrl = ctrl(item, path);
			}
		}
		return typeof ctrl === "function" ? ctrl(item, path) : ctrl;
	}
	exports.visit = visit;
}));
// node_modules/yaml/dist/parse/cst.js
var require_cst = /* @__PURE__ */ __commonJSMin(((exports) => {
	var cstScalar = require_cst_scalar();
	var cstStringify = require_cst_stringify();
	var cstVisit = require_cst_visit();
	/** The byte order mark */
	var BOM = "﻿";
	/** Start of doc-mode */
	var DOCUMENT = "";
	/** Unexpected end of flow-mode */
	var FLOW_END = "";
	/** Next token is a scalar value */
	var SCALAR = "";
	/** @returns \`true\` if \`token\` is a flow or block collection */
	var isCollection = (token) => !!token && "items" in token;
	/** @returns \`true\` if \`token\` is a flow or block scalar; not an alias */
	var isScalar = (token) => !!token && (token.type === "scalar" || token.type === "single-quoted-scalar" || token.type === "double-quoted-scalar" || token.type === "block-scalar");
	/* istanbul ignore next */
	/** Get a printable representation of a lexer token */
	function prettyToken(token) {
		switch (token) {
			case BOM: return "<BOM>";
			case DOCUMENT: return "<DOC>";
			case FLOW_END: return "<FLOW_END>";
			case SCALAR: return "<SCALAR>";
			default: return JSON.stringify(token);
		}
	}
	/** Identify the type of a lexer token. May return \`null\` for unknown tokens. */
	function tokenType(source) {
		switch (source) {
			case BOM: return "byte-order-mark";
			case DOCUMENT: return "doc-mode";
			case FLOW_END: return "flow-error-end";
			case SCALAR: return "scalar";
			case "---": return "doc-start";
			case "...": return "doc-end";
			case "":
			case "\\n":
			case "\\r\\n": return "newline";
			case "-": return "seq-item-ind";
			case "?": return "explicit-key-ind";
			case ":": return "map-value-ind";
			case "{": return "flow-map-start";
			case "}": return "flow-map-end";
			case "[": return "flow-seq-start";
			case "]": return "flow-seq-end";
			case ",": return "comma";
		}
		switch (source[0]) {
			case " ":
			case "	": return "space";
			case "#": return "comment";
			case "%": return "directive-line";
			case "*": return "alias";
			case "&": return "anchor";
			case "!": return "tag";
			case "'": return "single-quoted-scalar";
			case "\\"": return "double-quoted-scalar";
			case "|":
			case ">": return "block-scalar-header";
		}
		return null;
	}
	exports.createScalarToken = cstScalar.createScalarToken;
	exports.resolveAsScalar = cstScalar.resolveAsScalar;
	exports.setScalarValue = cstScalar.setScalarValue;
	exports.stringify = cstStringify.stringify;
	exports.visit = cstVisit.visit;
	exports.BOM = BOM;
	exports.DOCUMENT = DOCUMENT;
	exports.FLOW_END = FLOW_END;
	exports.SCALAR = SCALAR;
	exports.isCollection = isCollection;
	exports.isScalar = isScalar;
	exports.prettyToken = prettyToken;
	exports.tokenType = tokenType;
}));
// node_modules/yaml/dist/parse/lexer.js
var require_lexer = /* @__PURE__ */ __commonJSMin(((exports) => {
	var cst = require_cst();
	function isEmpty(ch) {
		switch (ch) {
			case void 0:
			case " ":
			case "\\n":
			case "\\r":
			case "	": return true;
			default: return false;
		}
	}
	var hexDigits = /* @__PURE__ */ new Set("0123456789ABCDEFabcdef");
	var tagChars = /* @__PURE__ */ new Set("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-#;/?:@&=+$_.!~*'()");
	var flowIndicatorChars = /* @__PURE__ */ new Set(",[]{}");
	var invalidAnchorChars = /* @__PURE__ */ new Set(" ,[]{}\\n\\r	");
	var isNotAnchorChar = (ch) => !ch || invalidAnchorChars.has(ch);
	/**
	* Splits an input string into lexical tokens, i.e. smaller strings that are
	* easily identifiable by \`tokens.tokenType()\`.
	*
	* Lexing starts always in a "stream" context. Incomplete input may be buffered
	* until a complete token can be emitted.
	*
	* In addition to slices of the original input, the following control characters
	* may also be emitted:
	*
	* - \`\\x02\` (Start of Text): A document starts with the next token
	* - \`\\x18\` (Cancel): Unexpected end of flow-mode (indicates an error)
	* - \`\\x1f\` (Unit Separator): Next token is a scalar value
	* - \`\\u{FEFF}\` (Byte order mark): Emitted separately outside documents
	*/
	var Lexer = class {
		constructor() {
			/**
			* Flag indicating whether the end of the current buffer marks the end of
			* all input
			*/
			this.atEnd = false;
			/**
			* Explicit indent set in block scalar header, as an offset from the current
			* minimum indent, so e.g. set to 1 from a header \`|2+\`. Set to -1 if not
			* explicitly set.
			*/
			this.blockScalarIndent = -1;
			/**
			* Block scalars that include a + (keep) chomping indicator in their header
			* include trailing empty lines, which are otherwise excluded from the
			* scalar's contents.
			*/
			this.blockScalarKeep = false;
			/** Current input */
			this.buffer = "";
			/**
			* Flag noting whether the map value indicator : can immediately follow this
			* node within a flow context.
			*/
			this.flowKey = false;
			/** Count of surrounding flow collection levels. */
			this.flowLevel = 0;
			/**
			* Minimum level of indentation required for next lines to be parsed as a
			* part of the current scalar value.
			*/
			this.indentNext = 0;
			/** Indentation level of the current line. */
			this.indentValue = 0;
			/** Position of the next \\n character. */
			this.lineEndPos = null;
			/** Stores the state of the lexer if reaching the end of incpomplete input */
			this.next = null;
			/** A pointer to \`buffer\`; the current position of the lexer. */
			this.pos = 0;
		}
		/**
		* Generate YAML tokens from the \`source\` string. If \`incomplete\`,
		* a part of the last line may be left as a buffer for the next call.
		*
		* @returns A generator of lexical tokens
		*/
		*lex(source, incomplete = false) {
			if (source) {
				if (typeof source !== "string") throw TypeError("source is not a string");
				this.buffer = this.buffer ? this.buffer + source : source;
				this.lineEndPos = null;
			}
			this.atEnd = !incomplete;
			let next = this.next ?? "stream";
			while (next && (incomplete || this.hasChars(1))) next = yield* this.parseNext(next);
		}
		atLineEnd() {
			let i = this.pos;
			let ch = this.buffer[i];
			while (ch === " " || ch === "	") ch = this.buffer[++i];
			if (!ch || ch === "#" || ch === "\\n") return true;
			if (ch === "\\r") return this.buffer[i + 1] === "\\n";
			return false;
		}
		charAt(n) {
			return this.buffer[this.pos + n];
		}
		continueScalar(offset) {
			let ch = this.buffer[offset];
			if (this.indentNext > 0) {
				let indent = 0;
				while (ch === " ") ch = this.buffer[++indent + offset];
				if (ch === "\\r") {
					const next = this.buffer[indent + offset + 1];
					if (next === "\\n" || !next && !this.atEnd) return offset + indent + 1;
				}
				return ch === "\\n" || indent >= this.indentNext || !ch && !this.atEnd ? offset + indent : -1;
			}
			if (ch === "-" || ch === ".") {
				const dt = this.buffer.substr(offset, 3);
				if ((dt === "---" || dt === "...") && isEmpty(this.buffer[offset + 3])) return -1;
			}
			return offset;
		}
		getLine() {
			let end = this.lineEndPos;
			if (typeof end !== "number" || end !== -1 && end < this.pos) {
				end = this.buffer.indexOf("\\n", this.pos);
				this.lineEndPos = end;
			}
			if (end === -1) return this.atEnd ? this.buffer.substring(this.pos) : null;
			if (this.buffer[end - 1] === "\\r") end -= 1;
			return this.buffer.substring(this.pos, end);
		}
		hasChars(n) {
			return this.pos + n <= this.buffer.length;
		}
		setNext(state) {
			this.buffer = this.buffer.substring(this.pos);
			this.pos = 0;
			this.lineEndPos = null;
			this.next = state;
			return null;
		}
		peek(n) {
			return this.buffer.substr(this.pos, n);
		}
		*parseNext(next) {
			switch (next) {
				case "stream": return yield* this.parseStream();
				case "line-start": return yield* this.parseLineStart();
				case "block-start": return yield* this.parseBlockStart();
				case "doc": return yield* this.parseDocument();
				case "flow": return yield* this.parseFlowCollection();
				case "quoted-scalar": return yield* this.parseQuotedScalar();
				case "block-scalar": return yield* this.parseBlockScalar();
				case "plain-scalar": return yield* this.parsePlainScalar();
			}
		}
		*parseStream() {
			let line = this.getLine();
			if (line === null) return this.setNext("stream");
			if (line[0] === cst.BOM) {
				yield* this.pushCount(1);
				line = line.substring(1);
			}
			if (line[0] === "%") {
				let dirEnd = line.length;
				let cs = line.indexOf("#");
				while (cs !== -1) {
					const ch = line[cs - 1];
					if (ch === " " || ch === "	") {
						dirEnd = cs - 1;
						break;
					} else cs = line.indexOf("#", cs + 1);
				}
				while (true) {
					const ch = line[dirEnd - 1];
					if (ch === " " || ch === "	") dirEnd -= 1;
					else break;
				}
				const n = (yield* this.pushCount(dirEnd)) + (yield* this.pushSpaces(true));
				yield* this.pushCount(line.length - n);
				this.pushNewline();
				return "stream";
			}
			if (this.atLineEnd()) {
				const sp = yield* this.pushSpaces(true);
				yield* this.pushCount(line.length - sp);
				yield* this.pushNewline();
				return "stream";
			}
			yield cst.DOCUMENT;
			return yield* this.parseLineStart();
		}
		*parseLineStart() {
			const ch = this.charAt(0);
			if (!ch && !this.atEnd) return this.setNext("line-start");
			if (ch === "-" || ch === ".") {
				if (!this.atEnd && !this.hasChars(4)) return this.setNext("line-start");
				const s = this.peek(3);
				if ((s === "---" || s === "...") && isEmpty(this.charAt(3))) {
					yield* this.pushCount(3);
					this.indentValue = 0;
					this.indentNext = 0;
					return s === "---" ? "doc" : "stream";
				}
			}
			this.indentValue = yield* this.pushSpaces(false);
			if (this.indentNext > this.indentValue && !isEmpty(this.charAt(1))) this.indentNext = this.indentValue;
			return yield* this.parseBlockStart();
		}
		*parseBlockStart() {
			const [ch0, ch1] = this.peek(2);
			if (!ch1 && !this.atEnd) return this.setNext("block-start");
			if ((ch0 === "-" || ch0 === "?" || ch0 === ":") && isEmpty(ch1)) {
				const n = (yield* this.pushCount(1)) + (yield* this.pushSpaces(true));
				this.indentNext = this.indentValue + 1;
				this.indentValue += n;
				return "block-start";
			}
			return "doc";
		}
		*parseDocument() {
			yield* this.pushSpaces(true);
			const line = this.getLine();
			if (line === null) return this.setNext("doc");
			let n = yield* this.pushIndicators();
			switch (line[n]) {
				case "#": yield* this.pushCount(line.length - n);
				case void 0:
					yield* this.pushNewline();
					return yield* this.parseLineStart();
				case "{":
				case "[":
					yield* this.pushCount(1);
					this.flowKey = false;
					this.flowLevel = 1;
					return "flow";
				case "}":
				case "]":
					yield* this.pushCount(1);
					return "doc";
				case "*":
					yield* this.pushUntil(isNotAnchorChar);
					return "doc";
				case "\\"":
				case "'": return yield* this.parseQuotedScalar();
				case "|":
				case ">":
					n += yield* this.parseBlockScalarHeader();
					n += yield* this.pushSpaces(true);
					yield* this.pushCount(line.length - n);
					yield* this.pushNewline();
					return yield* this.parseBlockScalar();
				default: return yield* this.parsePlainScalar();
			}
		}
		*parseFlowCollection() {
			let nl, sp;
			let indent = -1;
			do {
				nl = yield* this.pushNewline();
				if (nl > 0) {
					sp = yield* this.pushSpaces(false);
					this.indentValue = indent = sp;
				} else sp = 0;
				sp += yield* this.pushSpaces(true);
			} while (nl + sp > 0);
			const line = this.getLine();
			if (line === null) return this.setNext("flow");
			if (indent !== -1 && indent < this.indentNext && line[0] !== "#" || indent === 0 && (line.startsWith("---") || line.startsWith("...")) && isEmpty(line[3])) {
				if (!(indent === this.indentNext - 1 && this.flowLevel === 1 && (line[0] === "]" || line[0] === "}"))) {
					this.flowLevel = 0;
					yield cst.FLOW_END;
					return yield* this.parseLineStart();
				}
			}
			let n = 0;
			while (line[n] === ",") {
				n += yield* this.pushCount(1);
				n += yield* this.pushSpaces(true);
				this.flowKey = false;
			}
			n += yield* this.pushIndicators();
			switch (line[n]) {
				case void 0: return "flow";
				case "#":
					yield* this.pushCount(line.length - n);
					return "flow";
				case "{":
				case "[":
					yield* this.pushCount(1);
					this.flowKey = false;
					this.flowLevel += 1;
					return "flow";
				case "}":
				case "]":
					yield* this.pushCount(1);
					this.flowKey = true;
					this.flowLevel -= 1;
					return this.flowLevel ? "flow" : "doc";
				case "*":
					yield* this.pushUntil(isNotAnchorChar);
					return "flow";
				case "\\"":
				case "'":
					this.flowKey = true;
					return yield* this.parseQuotedScalar();
				case ":": {
					const next = this.charAt(1);
					if (this.flowKey || isEmpty(next) || next === ",") {
						this.flowKey = false;
						yield* this.pushCount(1);
						yield* this.pushSpaces(true);
						return "flow";
					}
				}
				default:
					this.flowKey = false;
					return yield* this.parsePlainScalar();
			}
		}
		*parseQuotedScalar() {
			const quote = this.charAt(0);
			let end = this.buffer.indexOf(quote, this.pos + 1);
			if (quote === "'") while (end !== -1 && this.buffer[end + 1] === "'") end = this.buffer.indexOf("'", end + 2);
			else while (end !== -1) {
				let n = 0;
				while (this.buffer[end - 1 - n] === "\\\\") n += 1;
				if (n % 2 === 0) break;
				end = this.buffer.indexOf("\\"", end + 1);
			}
			const qb = this.buffer.substring(0, end);
			let nl = qb.indexOf("\\n", this.pos);
			if (nl !== -1) {
				while (nl !== -1) {
					const cs = this.continueScalar(nl + 1);
					if (cs === -1) break;
					nl = qb.indexOf("\\n", cs);
				}
				if (nl !== -1) end = nl - (qb[nl - 1] === "\\r" ? 2 : 1);
			}
			if (end === -1) {
				if (!this.atEnd) return this.setNext("quoted-scalar");
				end = this.buffer.length;
			}
			yield* this.pushToIndex(end + 1, false);
			return this.flowLevel ? "flow" : "doc";
		}
		*parseBlockScalarHeader() {
			this.blockScalarIndent = -1;
			this.blockScalarKeep = false;
			let i = this.pos;
			while (true) {
				const ch = this.buffer[++i];
				if (ch === "+") this.blockScalarKeep = true;
				else if (ch > "0" && ch <= "9") this.blockScalarIndent = Number(ch) - 1;
				else if (ch !== "-") break;
			}
			return yield* this.pushUntil((ch) => isEmpty(ch) || ch === "#");
		}
		*parseBlockScalar() {
			let nl = this.pos - 1;
			let indent = 0;
			let ch;
			loop: for (let i = this.pos; ch = this.buffer[i]; ++i) switch (ch) {
				case " ":
					indent += 1;
					break;
				case "\\n":
					nl = i;
					indent = 0;
					break;
				case "\\r": {
					const next = this.buffer[i + 1];
					if (!next && !this.atEnd) return this.setNext("block-scalar");
					if (next === "\\n") break;
				}
				default: break loop;
			}
			if (!ch && !this.atEnd) return this.setNext("block-scalar");
			if (indent >= this.indentNext) {
				if (this.blockScalarIndent === -1) this.indentNext = indent;
				else this.indentNext = this.blockScalarIndent + (this.indentNext === 0 ? 1 : this.indentNext);
				do {
					const cs = this.continueScalar(nl + 1);
					if (cs === -1) break;
					nl = this.buffer.indexOf("\\n", cs);
				} while (nl !== -1);
				if (nl === -1) {
					if (!this.atEnd) return this.setNext("block-scalar");
					nl = this.buffer.length;
				}
			}
			let i = nl + 1;
			ch = this.buffer[i];
			while (ch === " ") ch = this.buffer[++i];
			if (ch === "	") {
				while (ch === "	" || ch === " " || ch === "\\r" || ch === "\\n") ch = this.buffer[++i];
				nl = i - 1;
			} else if (!this.blockScalarKeep) do {
				let i = nl - 1;
				let ch = this.buffer[i];
				if (ch === "\\r") ch = this.buffer[--i];
				const lastChar = i;
				while (ch === " ") ch = this.buffer[--i];
				if (ch === "\\n" && i >= this.pos && i + 1 + indent > lastChar) nl = i;
				else break;
			} while (true);
			yield cst.SCALAR;
			yield* this.pushToIndex(nl + 1, true);
			return yield* this.parseLineStart();
		}
		*parsePlainScalar() {
			const inFlow = this.flowLevel > 0;
			let end = this.pos - 1;
			let i = this.pos - 1;
			let ch;
			while (ch = this.buffer[++i]) if (ch === ":") {
				const next = this.buffer[i + 1];
				if (isEmpty(next) || inFlow && flowIndicatorChars.has(next)) break;
				end = i;
			} else if (isEmpty(ch)) {
				let next = this.buffer[i + 1];
				if (ch === "\\r") {
					if (next === "\\n") {
						i += 1;
						ch = "\\n";
						next = this.buffer[i + 1];
					} else end = i;
				}
				if (next === "#" || inFlow && flowIndicatorChars.has(next)) break;
				if (ch === "\\n") {
					const cs = this.continueScalar(i + 1);
					if (cs === -1) break;
					i = Math.max(i, cs - 2);
				}
			} else {
				if (inFlow && flowIndicatorChars.has(ch)) break;
				end = i;
			}
			if (!ch && !this.atEnd) return this.setNext("plain-scalar");
			yield cst.SCALAR;
			yield* this.pushToIndex(end + 1, true);
			return inFlow ? "flow" : "doc";
		}
		*pushCount(n) {
			if (n > 0) {
				yield this.buffer.substr(this.pos, n);
				this.pos += n;
				return n;
			}
			return 0;
		}
		*pushToIndex(i, allowEmpty) {
			const s = this.buffer.slice(this.pos, i);
			if (s) {
				yield s;
				this.pos += s.length;
				return s.length;
			} else if (allowEmpty) yield "";
			return 0;
		}
		*pushIndicators() {
			let n = 0;
			loop: while (true) {
				switch (this.charAt(0)) {
					case "!":
						n += yield* this.pushTag();
						n += yield* this.pushSpaces(true);
						continue loop;
					case "&":
						n += yield* this.pushUntil(isNotAnchorChar);
						n += yield* this.pushSpaces(true);
						continue loop;
					case "-":
					case "?":
					case ":": {
						const inFlow = this.flowLevel > 0;
						const ch1 = this.charAt(1);
						if (isEmpty(ch1) || inFlow && flowIndicatorChars.has(ch1)) {
							if (!inFlow) this.indentNext = this.indentValue + 1;
							else if (this.flowKey) this.flowKey = false;
							n += yield* this.pushCount(1);
							n += yield* this.pushSpaces(true);
							continue loop;
						}
					}
				}
				break loop;
			}
			return n;
		}
		*pushTag() {
			if (this.charAt(1) === "<") {
				let i = this.pos + 2;
				let ch = this.buffer[i];
				while (!isEmpty(ch) && ch !== ">") ch = this.buffer[++i];
				return yield* this.pushToIndex(ch === ">" ? i + 1 : i, false);
			} else {
				let i = this.pos + 1;
				let ch = this.buffer[i];
				while (ch) if (tagChars.has(ch)) ch = this.buffer[++i];
				else if (ch === "%" && hexDigits.has(this.buffer[i + 1]) && hexDigits.has(this.buffer[i + 2])) ch = this.buffer[i += 3];
				else break;
				return yield* this.pushToIndex(i, false);
			}
		}
		*pushNewline() {
			const ch = this.buffer[this.pos];
			if (ch === "\\n") return yield* this.pushCount(1);
			else if (ch === "\\r" && this.charAt(1) === "\\n") return yield* this.pushCount(2);
			else return 0;
		}
		*pushSpaces(allowTabs) {
			let i = this.pos - 1;
			let ch;
			do
				ch = this.buffer[++i];
			while (ch === " " || allowTabs && ch === "	");
			const n = i - this.pos;
			if (n > 0) {
				yield this.buffer.substr(this.pos, n);
				this.pos = i;
			}
			return n;
		}
		*pushUntil(test) {
			let i = this.pos;
			let ch = this.buffer[i];
			while (!test(ch)) ch = this.buffer[++i];
			return yield* this.pushToIndex(i, false);
		}
	};
	exports.Lexer = Lexer;
}));
// node_modules/yaml/dist/parse/line-counter.js
var require_line_counter = /* @__PURE__ */ __commonJSMin(((exports) => {
	/**
	* Tracks newlines during parsing in order to provide an efficient API for
	* determining the one-indexed \`{ line, col }\` position for any offset
	* within the input.
	*/
	var LineCounter = class {
		constructor() {
			this.lineStarts = [];
			/**
			* Should be called in ascending order. Otherwise, call
			* \`lineCounter.lineStarts.sort()\` before calling \`linePos()\`.
			*/
			this.addNewLine = (offset) => this.lineStarts.push(offset);
			/**
			* Performs a binary search and returns the 1-indexed { line, col }
			* position of \`offset\`. If \`line === 0\`, \`addNewLine\` has never been
			* called or \`offset\` is before the first known newline.
			*/
			this.linePos = (offset) => {
				let low = 0;
				let high = this.lineStarts.length;
				while (low < high) {
					const mid = low + high >> 1;
					if (this.lineStarts[mid] < offset) low = mid + 1;
					else high = mid;
				}
				if (this.lineStarts[low] === offset) return {
					line: low + 1,
					col: 1
				};
				if (low === 0) return {
					line: 0,
					col: offset
				};
				const start = this.lineStarts[low - 1];
				return {
					line: low,
					col: offset - start + 1
				};
			};
		}
	};
	exports.LineCounter = LineCounter;
}));
// node_modules/yaml/dist/parse/parser.js
var require_parser = /* @__PURE__ */ __commonJSMin(((exports) => {
	var node_process = __require("process");
	var cst = require_cst();
	var lexer = require_lexer();
	function includesToken(list, type) {
		for (let i = 0; i < list.length; ++i) if (list[i].type === type) return true;
		return false;
	}
	function findNonEmptyIndex(list) {
		for (let i = 0; i < list.length; ++i) switch (list[i].type) {
			case "space":
			case "comment":
			case "newline": break;
			default: return i;
		}
		return -1;
	}
	function isFlowToken(token) {
		switch (token?.type) {
			case "alias":
			case "scalar":
			case "single-quoted-scalar":
			case "double-quoted-scalar":
			case "flow-collection": return true;
			default: return false;
		}
	}
	function getPrevProps(parent) {
		switch (parent.type) {
			case "document": return parent.start;
			case "block-map": {
				const it = parent.items[parent.items.length - 1];
				return it.sep ?? it.start;
			}
			case "block-seq": return parent.items[parent.items.length - 1].start;
			/* istanbul ignore next should not happen */
			default: return [];
		}
	}
	/** Note: May modify input array */
	function getFirstKeyStartProps(prev) {
		if (prev.length === 0) return [];
		let i = prev.length;
		loop: while (--i >= 0) switch (prev[i].type) {
			case "doc-start":
			case "explicit-key-ind":
			case "map-value-ind":
			case "seq-item-ind":
			case "newline": break loop;
		}
		while (prev[++i]?.type === "space");
		return prev.splice(i, prev.length);
	}
	function arrayPushArray(target, source) {
		if (source.length < 1e5) Array.prototype.push.apply(target, source);
		else for (let i = 0; i < source.length; ++i) target.push(source[i]);
	}
	function fixFlowSeqItems(fc) {
		if (fc.start.type === "flow-seq-start") {
			for (const it of fc.items) if (it.sep && !it.value && !includesToken(it.start, "explicit-key-ind") && !includesToken(it.sep, "map-value-ind")) {
				if (it.key) it.value = it.key;
				delete it.key;
				if (isFlowToken(it.value)) {
					if (it.value.end) arrayPushArray(it.value.end, it.sep);
					else it.value.end = it.sep;
				} else arrayPushArray(it.start, it.sep);
				delete it.sep;
			}
		}
	}
	/**
	* A YAML concrete syntax tree (CST) parser
	*
	* \`\`\`ts
	* const src: string = ...
	* for (const token of new Parser().parse(src)) {
	*   // token: Token
	* }
	* \`\`\`
	*
	* To use the parser with a user-provided lexer:
	*
	* \`\`\`ts
	* function* parse(source: string, lexer: Lexer) {
	*   const parser = new Parser()
	*   for (const lexeme of lexer.lex(source))
	*     yield* parser.next(lexeme)
	*   yield* parser.end()
	* }
	*
	* const src: string = ...
	* const lexer = new Lexer()
	* for (const token of parse(src, lexer)) {
	*   // token: Token
	* }
	* \`\`\`
	*/
	var Parser = class {
		/**
		* @param onNewLine - If defined, called separately with the start position of
		*   each new line (in \`parse()\`, including the start of input).
		*/
		constructor(onNewLine) {
			/** If true, space and sequence indicators count as indentation */
			this.atNewLine = true;
			/** If true, next token is a scalar value */
			this.atScalar = false;
			/** Current indentation level */
			this.indent = 0;
			/** Current offset since the start of parsing */
			this.offset = 0;
			/** On the same line with a block map key */
			this.onKeyLine = false;
			/** Top indicates the node that's currently being built */
			this.stack = [];
			/** The source of the current token, set in parse() */
			this.source = "";
			/** The type of the current token, set in parse() */
			this.type = "";
			this.lexer = new lexer.Lexer();
			this.onNewLine = onNewLine;
		}
		/**
		* Parse \`source\` as a YAML stream.
		* If \`incomplete\`, a part of the last line may be left as a buffer for the next call.
		*
		* Errors are not thrown, but yielded as \`{ type: 'error', message }\` tokens.
		*
		* @returns A generator of tokens representing each directive, document, and other structure.
		*/
		*parse(source, incomplete = false) {
			if (this.onNewLine && this.offset === 0) this.onNewLine(0);
			for (const lexeme of this.lexer.lex(source, incomplete)) yield* this.next(lexeme);
			if (!incomplete) yield* this.end();
		}
		/**
		* Advance the parser by the \`source\` of one lexical token.
		*/
		*next(source) {
			this.source = source;
			if (node_process.env.LOG_TOKENS) console.log("|", cst.prettyToken(source));
			if (this.atScalar) {
				this.atScalar = false;
				yield* this.step();
				this.offset += source.length;
				return;
			}
			const type = cst.tokenType(source);
			if (!type) {
				const message = \`Not a YAML token: \${source}\`;
				yield* this.pop({
					type: "error",
					offset: this.offset,
					message,
					source
				});
				this.offset += source.length;
			} else if (type === "scalar") {
				this.atNewLine = false;
				this.atScalar = true;
				this.type = "scalar";
			} else {
				this.type = type;
				yield* this.step();
				switch (type) {
					case "newline":
						this.atNewLine = true;
						this.indent = 0;
						if (this.onNewLine) this.onNewLine(this.offset + source.length);
						break;
					case "space":
						if (this.atNewLine && source[0] === " ") this.indent += source.length;
						break;
					case "explicit-key-ind":
					case "map-value-ind":
					case "seq-item-ind":
						if (this.atNewLine) this.indent += source.length;
						break;
					case "doc-mode":
					case "flow-error-end": return;
					default: this.atNewLine = false;
				}
				this.offset += source.length;
			}
		}
		/** Call at end of input to push out any remaining constructions */
		*end() {
			while (this.stack.length > 0) yield* this.pop();
		}
		get sourceToken() {
			return {
				type: this.type,
				offset: this.offset,
				indent: this.indent,
				source: this.source
			};
		}
		*step() {
			const top = this.peek(1);
			if (this.type === "doc-end" && top?.type !== "doc-end") {
				while (this.stack.length > 0) yield* this.pop();
				this.stack.push({
					type: "doc-end",
					offset: this.offset,
					source: this.source
				});
				return;
			}
			if (!top) return yield* this.stream();
			switch (top.type) {
				case "document": return yield* this.document(top);
				case "alias":
				case "scalar":
				case "single-quoted-scalar":
				case "double-quoted-scalar": return yield* this.scalar(top);
				case "block-scalar": return yield* this.blockScalar(top);
				case "block-map": return yield* this.blockMap(top);
				case "block-seq": return yield* this.blockSequence(top);
				case "flow-collection": return yield* this.flowCollection(top);
				case "doc-end": return yield* this.documentEnd(top);
			}
			/* istanbul ignore next should not happen */
			yield* this.pop();
		}
		peek(n) {
			return this.stack[this.stack.length - n];
		}
		*pop(error) {
			const token = error ?? this.stack.pop();
			/* istanbul ignore if should not happen */
			if (!token) yield {
				type: "error",
				offset: this.offset,
				source: "",
				message: "Tried to pop an empty stack"
			};
			else if (this.stack.length === 0) yield token;
			else {
				const top = this.peek(1);
				if (token.type === "block-scalar") token.indent = "indent" in top ? top.indent : 0;
				else if (token.type === "flow-collection" && top.type === "document") token.indent = 0;
				if (token.type === "flow-collection") fixFlowSeqItems(token);
				switch (top.type) {
					case "document":
						top.value = token;
						break;
					case "block-scalar":
						top.props.push(token);
						break;
					case "block-map": {
						const it = top.items[top.items.length - 1];
						if (it.value) {
							top.items.push({
								start: [],
								key: token,
								sep: []
							});
							this.onKeyLine = true;
							return;
						} else if (it.sep) it.value = token;
						else {
							Object.assign(it, {
								key: token,
								sep: []
							});
							this.onKeyLine = !it.explicitKey;
							return;
						}
						break;
					}
					case "block-seq": {
						const it = top.items[top.items.length - 1];
						if (it.value) top.items.push({
							start: [],
							value: token
						});
						else it.value = token;
						break;
					}
					case "flow-collection": {
						const it = top.items[top.items.length - 1];
						if (!it || it.value) top.items.push({
							start: [],
							key: token,
							sep: []
						});
						else if (it.sep) it.value = token;
						else Object.assign(it, {
							key: token,
							sep: []
						});
						return;
					}
					/* istanbul ignore next should not happen */
					default:
						yield* this.pop();
						yield* this.pop(token);
				}
				if ((top.type === "document" || top.type === "block-map" || top.type === "block-seq") && (token.type === "block-map" || token.type === "block-seq")) {
					const last = token.items[token.items.length - 1];
					if (last && !last.sep && !last.value && last.start.length > 0 && findNonEmptyIndex(last.start) === -1 && (token.indent === 0 || last.start.every((st) => st.type !== "comment" || st.indent < token.indent))) {
						if (top.type === "document") top.end = last.start;
						else top.items.push({ start: last.start });
						token.items.splice(-1, 1);
					}
				}
			}
		}
		*stream() {
			switch (this.type) {
				case "directive-line":
					yield {
						type: "directive",
						offset: this.offset,
						source: this.source
					};
					return;
				case "byte-order-mark":
				case "space":
				case "comment":
				case "newline":
					yield this.sourceToken;
					return;
				case "doc-mode":
				case "doc-start": {
					const doc = {
						type: "document",
						offset: this.offset,
						start: []
					};
					if (this.type === "doc-start") doc.start.push(this.sourceToken);
					this.stack.push(doc);
					return;
				}
			}
			yield {
				type: "error",
				offset: this.offset,
				message: \`Unexpected \${this.type} token in YAML stream\`,
				source: this.source
			};
		}
		*document(doc) {
			if (doc.value) return yield* this.lineEnd(doc);
			switch (this.type) {
				case "doc-start":
					if (findNonEmptyIndex(doc.start) !== -1) {
						yield* this.pop();
						yield* this.step();
					} else doc.start.push(this.sourceToken);
					return;
				case "anchor":
				case "tag":
				case "space":
				case "comment":
				case "newline":
					doc.start.push(this.sourceToken);
					return;
			}
			const bv = this.startBlockValue(doc);
			if (bv) this.stack.push(bv);
			else yield {
				type: "error",
				offset: this.offset,
				message: \`Unexpected \${this.type} token in YAML document\`,
				source: this.source
			};
		}
		*scalar(scalar) {
			if (this.type === "map-value-ind") {
				const start = getFirstKeyStartProps(getPrevProps(this.peek(2)));
				let sep;
				if (scalar.end) {
					sep = scalar.end;
					sep.push(this.sourceToken);
					delete scalar.end;
				} else sep = [this.sourceToken];
				const map = {
					type: "block-map",
					offset: scalar.offset,
					indent: scalar.indent,
					items: [{
						start,
						key: scalar,
						sep
					}]
				};
				this.onKeyLine = true;
				this.stack[this.stack.length - 1] = map;
			} else yield* this.lineEnd(scalar);
		}
		*blockScalar(scalar) {
			switch (this.type) {
				case "space":
				case "comment":
				case "newline":
					scalar.props.push(this.sourceToken);
					return;
				case "scalar":
					scalar.source = this.source;
					this.atNewLine = true;
					this.indent = 0;
					if (this.onNewLine) {
						let nl = this.source.indexOf("\\n") + 1;
						while (nl !== 0) {
							this.onNewLine(this.offset + nl);
							nl = this.source.indexOf("\\n", nl) + 1;
						}
					}
					yield* this.pop();
					break;
				/* istanbul ignore next should not happen */
				default:
					yield* this.pop();
					yield* this.step();
			}
		}
		*blockMap(map) {
			const it = map.items[map.items.length - 1];
			switch (this.type) {
				case "newline":
					this.onKeyLine = false;
					if (it.value) {
						const end = "end" in it.value ? it.value.end : void 0;
						if ((Array.isArray(end) ? end[end.length - 1] : void 0)?.type === "comment") end?.push(this.sourceToken);
						else map.items.push({ start: [this.sourceToken] });
					} else if (it.sep) it.sep.push(this.sourceToken);
					else it.start.push(this.sourceToken);
					return;
				case "space":
				case "comment":
					if (it.value) map.items.push({ start: [this.sourceToken] });
					else if (it.sep) it.sep.push(this.sourceToken);
					else {
						if (this.atIndentedComment(it.start, map.indent)) {
							const end = map.items[map.items.length - 2]?.value?.end;
							if (Array.isArray(end)) {
								arrayPushArray(end, it.start);
								end.push(this.sourceToken);
								map.items.pop();
								return;
							}
						}
						it.start.push(this.sourceToken);
					}
					return;
			}
			if (this.indent >= map.indent) {
				const atMapIndent = !this.onKeyLine && this.indent === map.indent;
				const atNextItem = atMapIndent && (it.sep || it.explicitKey) && this.type !== "seq-item-ind";
				let start = [];
				if (atNextItem && it.sep && !it.value) {
					const nl = [];
					for (let i = 0; i < it.sep.length; ++i) {
						const st = it.sep[i];
						switch (st.type) {
							case "newline":
								nl.push(i);
								break;
							case "space": break;
							case "comment":
								if (st.indent > map.indent) nl.length = 0;
								break;
							default: nl.length = 0;
						}
					}
					if (nl.length >= 2) start = it.sep.splice(nl[1]);
				}
				switch (this.type) {
					case "anchor":
					case "tag":
						if (atNextItem || it.value) {
							start.push(this.sourceToken);
							map.items.push({ start });
							this.onKeyLine = true;
						} else if (it.sep) it.sep.push(this.sourceToken);
						else it.start.push(this.sourceToken);
						return;
					case "explicit-key-ind":
						if (!it.sep && !it.explicitKey) {
							it.start.push(this.sourceToken);
							it.explicitKey = true;
						} else if (atNextItem || it.value) {
							start.push(this.sourceToken);
							map.items.push({
								start,
								explicitKey: true
							});
						} else this.stack.push({
							type: "block-map",
							offset: this.offset,
							indent: this.indent,
							items: [{
								start: [this.sourceToken],
								explicitKey: true
							}]
						});
						this.onKeyLine = true;
						return;
					case "map-value-ind":
						if (it.explicitKey) {
							if (!it.sep) {
								if (includesToken(it.start, "newline")) Object.assign(it, {
									key: null,
									sep: [this.sourceToken]
								});
								else {
									const start = getFirstKeyStartProps(it.start);
									this.stack.push({
										type: "block-map",
										offset: this.offset,
										indent: this.indent,
										items: [{
											start,
											key: null,
											sep: [this.sourceToken]
										}]
									});
								}
							} else if (it.value) map.items.push({
								start: [],
								key: null,
								sep: [this.sourceToken]
							});
							else if (includesToken(it.sep, "map-value-ind")) this.stack.push({
								type: "block-map",
								offset: this.offset,
								indent: this.indent,
								items: [{
									start,
									key: null,
									sep: [this.sourceToken]
								}]
							});
							else if (isFlowToken(it.key) && !includesToken(it.sep, "newline")) {
								const start = getFirstKeyStartProps(it.start);
								const key = it.key;
								const sep = it.sep;
								sep.push(this.sourceToken);
								delete it.key;
								delete it.sep;
								this.stack.push({
									type: "block-map",
									offset: this.offset,
									indent: this.indent,
									items: [{
										start,
										key,
										sep
									}]
								});
							} else if (start.length > 0) it.sep = it.sep.concat(start, this.sourceToken);
							else it.sep.push(this.sourceToken);
						} else if (!it.sep) Object.assign(it, {
							key: null,
							sep: [this.sourceToken]
						});
						else if (it.value || atNextItem) map.items.push({
							start,
							key: null,
							sep: [this.sourceToken]
						});
						else if (includesToken(it.sep, "map-value-ind")) this.stack.push({
							type: "block-map",
							offset: this.offset,
							indent: this.indent,
							items: [{
								start: [],
								key: null,
								sep: [this.sourceToken]
							}]
						});
						else it.sep.push(this.sourceToken);
						this.onKeyLine = true;
						return;
					case "alias":
					case "scalar":
					case "single-quoted-scalar":
					case "double-quoted-scalar": {
						const fs = this.flowScalar(this.type);
						if (atNextItem || it.value) {
							map.items.push({
								start,
								key: fs,
								sep: []
							});
							this.onKeyLine = true;
						} else if (it.sep) this.stack.push(fs);
						else {
							Object.assign(it, {
								key: fs,
								sep: []
							});
							this.onKeyLine = true;
						}
						return;
					}
					default: {
						const bv = this.startBlockValue(map);
						if (bv) {
							if (bv.type === "block-seq") {
								if (!it.explicitKey && it.sep && !includesToken(it.sep, "newline")) {
									yield* this.pop({
										type: "error",
										offset: this.offset,
										message: "Unexpected block-seq-ind on same line with key",
										source: this.source
									});
									return;
								}
							} else if (atMapIndent) map.items.push({ start });
							this.stack.push(bv);
							return;
						}
					}
				}
			}
			yield* this.pop();
			yield* this.step();
		}
		*blockSequence(seq) {
			const it = seq.items[seq.items.length - 1];
			switch (this.type) {
				case "newline":
					if (it.value) {
						const end = "end" in it.value ? it.value.end : void 0;
						if ((Array.isArray(end) ? end[end.length - 1] : void 0)?.type === "comment") end?.push(this.sourceToken);
						else seq.items.push({ start: [this.sourceToken] });
					} else it.start.push(this.sourceToken);
					return;
				case "space":
				case "comment":
					if (it.value) seq.items.push({ start: [this.sourceToken] });
					else {
						if (this.atIndentedComment(it.start, seq.indent)) {
							const end = seq.items[seq.items.length - 2]?.value?.end;
							if (Array.isArray(end)) {
								arrayPushArray(end, it.start);
								end.push(this.sourceToken);
								seq.items.pop();
								return;
							}
						}
						it.start.push(this.sourceToken);
					}
					return;
				case "anchor":
				case "tag":
					if (it.value || this.indent <= seq.indent) break;
					it.start.push(this.sourceToken);
					return;
				case "seq-item-ind":
					if (this.indent !== seq.indent) break;
					if (it.value || includesToken(it.start, "seq-item-ind")) seq.items.push({ start: [this.sourceToken] });
					else it.start.push(this.sourceToken);
					return;
			}
			if (this.indent > seq.indent) {
				const bv = this.startBlockValue(seq);
				if (bv) {
					this.stack.push(bv);
					return;
				}
			}
			yield* this.pop();
			yield* this.step();
		}
		*flowCollection(fc) {
			const it = fc.items[fc.items.length - 1];
			if (this.type === "flow-error-end") {
				let top;
				do {
					yield* this.pop();
					top = this.peek(1);
				} while (top?.type === "flow-collection");
			} else if (fc.end.length === 0) {
				switch (this.type) {
					case "comma":
					case "explicit-key-ind":
						if (!it || it.sep) fc.items.push({ start: [this.sourceToken] });
						else it.start.push(this.sourceToken);
						return;
					case "map-value-ind":
						if (!it || it.value) fc.items.push({
							start: [],
							key: null,
							sep: [this.sourceToken]
						});
						else if (it.sep) it.sep.push(this.sourceToken);
						else Object.assign(it, {
							key: null,
							sep: [this.sourceToken]
						});
						return;
					case "space":
					case "comment":
					case "newline":
					case "anchor":
					case "tag":
						if (!it || it.value) fc.items.push({ start: [this.sourceToken] });
						else if (it.sep) it.sep.push(this.sourceToken);
						else it.start.push(this.sourceToken);
						return;
					case "alias":
					case "scalar":
					case "single-quoted-scalar":
					case "double-quoted-scalar": {
						const fs = this.flowScalar(this.type);
						if (!it || it.value) fc.items.push({
							start: [],
							key: fs,
							sep: []
						});
						else if (it.sep) this.stack.push(fs);
						else Object.assign(it, {
							key: fs,
							sep: []
						});
						return;
					}
					case "flow-map-end":
					case "flow-seq-end":
						fc.end.push(this.sourceToken);
						return;
				}
				const bv = this.startBlockValue(fc);
				/* istanbul ignore else should not happen */
				if (bv) this.stack.push(bv);
				else {
					yield* this.pop();
					yield* this.step();
				}
			} else {
				const parent = this.peek(2);
				if (parent.type === "block-map" && (this.type === "map-value-ind" && parent.indent === fc.indent || this.type === "newline" && !parent.items[parent.items.length - 1].sep)) {
					yield* this.pop();
					yield* this.step();
				} else if (this.type === "map-value-ind" && parent.type !== "flow-collection") {
					const start = getFirstKeyStartProps(getPrevProps(parent));
					fixFlowSeqItems(fc);
					const sep = fc.end.splice(1, fc.end.length);
					sep.push(this.sourceToken);
					const map = {
						type: "block-map",
						offset: fc.offset,
						indent: fc.indent,
						items: [{
							start,
							key: fc,
							sep
						}]
					};
					this.onKeyLine = true;
					this.stack[this.stack.length - 1] = map;
				} else yield* this.lineEnd(fc);
			}
		}
		flowScalar(type) {
			if (this.onNewLine) {
				let nl = this.source.indexOf("\\n") + 1;
				while (nl !== 0) {
					this.onNewLine(this.offset + nl);
					nl = this.source.indexOf("\\n", nl) + 1;
				}
			}
			return {
				type,
				offset: this.offset,
				indent: this.indent,
				source: this.source
			};
		}
		startBlockValue(parent) {
			switch (this.type) {
				case "alias":
				case "scalar":
				case "single-quoted-scalar":
				case "double-quoted-scalar": return this.flowScalar(this.type);
				case "block-scalar-header": return {
					type: "block-scalar",
					offset: this.offset,
					indent: this.indent,
					props: [this.sourceToken],
					source: ""
				};
				case "flow-map-start":
				case "flow-seq-start": return {
					type: "flow-collection",
					offset: this.offset,
					indent: this.indent,
					start: this.sourceToken,
					items: [],
					end: []
				};
				case "seq-item-ind": return {
					type: "block-seq",
					offset: this.offset,
					indent: this.indent,
					items: [{ start: [this.sourceToken] }]
				};
				case "explicit-key-ind": {
					this.onKeyLine = true;
					const start = getFirstKeyStartProps(getPrevProps(parent));
					start.push(this.sourceToken);
					return {
						type: "block-map",
						offset: this.offset,
						indent: this.indent,
						items: [{
							start,
							explicitKey: true
						}]
					};
				}
				case "map-value-ind": {
					this.onKeyLine = true;
					const start = getFirstKeyStartProps(getPrevProps(parent));
					return {
						type: "block-map",
						offset: this.offset,
						indent: this.indent,
						items: [{
							start,
							key: null,
							sep: [this.sourceToken]
						}]
					};
				}
			}
			return null;
		}
		atIndentedComment(start, indent) {
			if (this.type !== "comment") return false;
			if (this.indent <= indent) return false;
			return start.every((st) => st.type === "newline" || st.type === "space");
		}
		*documentEnd(docEnd) {
			if (this.type !== "doc-mode") {
				if (docEnd.end) docEnd.end.push(this.sourceToken);
				else docEnd.end = [this.sourceToken];
				if (this.type === "newline") yield* this.pop();
			}
		}
		*lineEnd(token) {
			switch (this.type) {
				case "comma":
				case "doc-start":
				case "doc-end":
				case "flow-seq-end":
				case "flow-map-end":
				case "map-value-ind":
					yield* this.pop();
					yield* this.step();
					break;
				case "newline": this.onKeyLine = false;
				default:
					if (token.end) token.end.push(this.sourceToken);
					else token.end = [this.sourceToken];
					if (this.type === "newline") yield* this.pop();
			}
		}
	};
	exports.Parser = Parser;
}));
// node_modules/yaml/dist/public-api.js
var require_public_api = /* @__PURE__ */ __commonJSMin(((exports) => {
	var composer = require_composer();
	var Document = require_Document();
	var errors = require_errors();
	var log = require_log();
	var identity = require_identity();
	var lineCounter = require_line_counter();
	var parser = require_parser();
	function parseOptions(options) {
		const prettyErrors = options.prettyErrors !== false;
		return {
			lineCounter: options.lineCounter || prettyErrors && new lineCounter.LineCounter() || null,
			prettyErrors
		};
	}
	/**
	* Parse the input as a stream of YAML documents.
	*
	* Documents should be separated from each other by \`...\` or \`---\` marker lines.
	*
	* @returns If an empty \`docs\` array is returned, it will be of type
	*   EmptyStream and contain additional stream information. In
	*   TypeScript, you should use \`'empty' in docs\` as a type guard for it.
	*/
	function parseAllDocuments(source, options = {}) {
		const { lineCounter, prettyErrors } = parseOptions(options);
		const parser$1 = new parser.Parser(lineCounter?.addNewLine);
		const composer$1 = new composer.Composer(options);
		const docs = Array.from(composer$1.compose(parser$1.parse(source)));
		if (prettyErrors && lineCounter) for (const doc of docs) {
			doc.errors.forEach(errors.prettifyError(source, lineCounter));
			doc.warnings.forEach(errors.prettifyError(source, lineCounter));
		}
		if (docs.length > 0) return docs;
		return Object.assign([], { empty: true }, composer$1.streamInfo());
	}
	/** Parse an input string into a single YAML.Document */
	function parseDocument(source, options = {}) {
		const { lineCounter, prettyErrors } = parseOptions(options);
		const parser$1 = new parser.Parser(lineCounter?.addNewLine);
		const composer$1 = new composer.Composer(options);
		let doc = null;
		for (const _doc of composer$1.compose(parser$1.parse(source), true, source.length)) if (!doc) doc = _doc;
		else if (doc.options.logLevel !== "silent") {
			doc.errors.push(new errors.YAMLParseError(_doc.range.slice(0, 2), "MULTIPLE_DOCS", "Source contains multiple documents; please use YAML.parseAllDocuments()"));
			break;
		}
		if (prettyErrors && lineCounter) {
			doc.errors.forEach(errors.prettifyError(source, lineCounter));
			doc.warnings.forEach(errors.prettifyError(source, lineCounter));
		}
		return doc;
	}
	function parse(src, reviver, options) {
		let _reviver = void 0;
		if (typeof reviver === "function") _reviver = reviver;
		else if (options === void 0 && reviver && typeof reviver === "object") options = reviver;
		const doc = parseDocument(src, options);
		if (!doc) return null;
		doc.warnings.forEach((warning) => log.warn(doc.options.logLevel, warning));
		if (doc.errors.length > 0) {
			if (doc.options.logLevel !== "silent") throw doc.errors[0];
			else doc.errors = [];
		}
		return doc.toJS(Object.assign({ reviver: _reviver }, options));
	}
	function stringify(value, replacer, options) {
		let _replacer = null;
		if (typeof replacer === "function" || Array.isArray(replacer)) _replacer = replacer;
		else if (options === void 0 && replacer) options = replacer;
		if (typeof options === "string") options = options.length;
		if (typeof options === "number") {
			const indent = Math.round(options);
			options = indent < 1 ? void 0 : indent > 8 ? { indent: 8 } : { indent };
		}
		if (value === void 0) {
			const { keepUndefined } = options ?? replacer ?? {};
			if (!keepUndefined) return void 0;
		}
		if (identity.isDocument(value) && !_replacer) return value.toString(options);
		return new Document.Document(value, _replacer, options).toString(options);
	}
	exports.parse = parse;
	exports.parseAllDocuments = parseAllDocuments;
	exports.parseDocument = parseDocument;
	exports.stringify = stringify;
}));
// src/core/front.ts
var import_dist = (/* @__PURE__ */ __commonJSMin(((exports) => {
	var composer = require_composer();
	var Document = require_Document();
	var Schema = require_Schema();
	var errors = require_errors();
	var Alias = require_Alias();
	var identity = require_identity();
	var Pair = require_Pair();
	var Scalar = require_Scalar();
	var YAMLMap = require_YAMLMap();
	var YAMLSeq = require_YAMLSeq();
	require_cst();
	var lexer = require_lexer();
	var lineCounter = require_line_counter();
	var parser = require_parser();
	var publicApi = require_public_api();
	var visit = require_visit();
	exports.Composer = composer.Composer;
	exports.Document = Document.Document;
	exports.Schema = Schema.Schema;
	exports.YAMLError = errors.YAMLError;
	exports.YAMLParseError = errors.YAMLParseError;
	exports.YAMLWarning = errors.YAMLWarning;
	exports.Alias = Alias.Alias;
	exports.isAlias = identity.isAlias;
	exports.isCollection = identity.isCollection;
	exports.isDocument = identity.isDocument;
	exports.isMap = identity.isMap;
	exports.isNode = identity.isNode;
	exports.isPair = identity.isPair;
	exports.isScalar = identity.isScalar;
	exports.isSeq = identity.isSeq;
	exports.Pair = Pair.Pair;
	exports.Scalar = Scalar.Scalar;
	exports.YAMLMap = YAMLMap.YAMLMap;
	exports.YAMLSeq = YAMLSeq.YAMLSeq;
	exports.Lexer = lexer.Lexer;
	exports.LineCounter = lineCounter.LineCounter;
	exports.Parser = parser.Parser;
	exports.parse = publicApi.parse;
	exports.parseAllDocuments = publicApi.parseAllDocuments;
	exports.parseDocument = publicApi.parseDocument;
	exports.stringify = publicApi.stringify;
	exports.visit = visit.visit;
	exports.visitAsync = visit.visitAsync;
})))();
var HEAD = /^\\uFEFF?---[ \\t]*\\r?\\n([\\s\\S]*?)(?:\\r?\\n)?---[ \\t]*(?:\\r?\\n|$)/;
var parse = (yaml) => (0, import_dist.parseDocument)(yaml, {
	version: "1.2",
	prettyErrors: false,
	uniqueKeys: true
});
/** «title: الذاكرة: كيف تعمل» is no YAML, and yet everybody writes it. Such a line is read as it was meant. */
var quoted = (yaml) => yaml.replace(/^([\\w-]+):[ \\t]+(?!["'[{|>&*!%@\`#])(.*(?::[ \\t]|:$|[ \\t]#).*)$/gm, (_, k, v) => \`\${k}: \${JSON.stringify(v.trim())}\`);
function parsed(yaml) {
	const doc = parse(yaml);
	if (!doc.errors.length) return {
		doc,
		mended: false
	};
	const again = parse(quoted(yaml));
	return again.errors.length ? {
		doc,
		mended: false
	} : {
		doc: again,
		mended: true
	};
}
/** Undefined when the file has no head at all: then it is a document like any other. */
function readFront(src) {
	const m = HEAD.exec(src);
	if (!m) return void 0;
	const { doc, mended } = parsed(m[1]), errors = doc.errors.map((e) => e.message.split("\\n")[0]);
	let data;
	try {
		data = doc.toJS({ maxAliasCount: 50 });
	} catch (e) {
		errors.push(String(e instanceof Error ? e.message : e));
	}
	if (data !== null && data !== void 0 && (typeof data !== "object" || Array.isArray(data))) errors.push("the head is not a list of names and values");
	return {
		data: data && typeof data === "object" && !Array.isArray(data) ? data : {},
		body: src.slice(m[0].length).replace(/^(?:[ \\t]*\\r?\\n)+/, ""),
		line: 1 + (src.slice(0, src.length - src.slice(m[0].length).replace(/^(?:[ \\t]*\\r?\\n)+/, "").length).match(/\\n/g)?.length ?? 0),
		errors,
		mended
	};
}
var empty = (v) => v === void 0 || v === null || v === "" || Array.isArray(v) && !v.length || typeof v === "object" && !Array.isArray(v) && !Object.keys(v).length;
/** Without the values that say nothing, also inside lists and groups. */
function trim(v) {
	if (Array.isArray(v)) return v.map(trim).filter((x) => !empty(x));
	if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, trim(x)]).filter(([, x]) => !empty(x)));
	return typeof v === "string" ? v.trim() : v;
}
/** Long words stand on lines of their own, and short lists of short words on one line. */
function neat(doc) {
	(0, import_dist.visit)(doc, {
		Scalar(key, node) {
			if (key === "key" || typeof node.value !== "string") return;
			if (node.value.includes("\\n")) node.type = "BLOCK_LITERAL";
			else if (node.value.length > 110) node.type = "BLOCK_FOLDED";
		},
		Seq(_, node) {
			node.flow = node.items.every((i) => (0, import_dist.isScalar)(i) && (typeof i.value !== "string" || i.value.length < 40 && !/[,،\\n[\\]{}#:]/.test(i.value))) && node.items.length > 0 && node.items.reduce((n, i) => n + String(i.value).length + 2, 0) < 100;
		}
	});
}
var text = (doc) => doc.toString({
	lineWidth: 110,
	minContentWidth: 40,
	flowCollectionPadding: false
}).trimEnd();
function writeFront(data, body = "") {
	const doc = new import_dist.Document(trim(data));
	neat(doc);
	const b = body.trim();
	return \`---\\n\${text(doc)}\\n---\\n\${b ? \`\\n\${b}\\n\` : ""}\`;
}
/** Changes some values and leaves the rest of the file as it is: its order, its remarks, its words. An empty value takes the name away. */
function changeFront(src, change, body) {
	const m = HEAD.exec(src);
	if (!m) return writeFront(change, body ?? src);
	const { doc } = parsed(m[1]);
	if (doc.errors.length) throw new Error(\`the head of this file cannot be read: \${doc.errors[0].message.split("\\n")[0]}\`);
	if (!(0, import_dist.isMap)(doc.contents)) doc.contents = doc.createNode({});
	for (const [k, raw] of Object.entries(change)) {
		const v = trim(raw);
		if (empty(v)) doc.delete(k);
		else {
			const node = doc.createNode(v), part = new import_dist.Document(v);
			neat(part);
			doc.set(k, part.contents ?? node);
		}
	}
	const rest = body === void 0 ? src.slice(m[0].length) : body.trim() ? \`\\n\${body.trim()}\\n\` : "";
	return \`---\\n\${text(doc)}\\n---\\n\${rest}\`;
}
// src/core/schema.ts
/** Every kind also has what all records have. */
function readSchemas(files) {
	const all = /* @__PURE__ */ new Map();
	for (const f of files) {
		const name = /(?:^|\\/)([a-z][a-z-]*)\\.json$/.exec(f.path)?.[1];
		if (!name) continue;
		try {
			const s = JSON.parse(f.text);
			all.set(s.$id ?? name, {
				...s,
				$id: s.$id ?? name
			});
		} catch {}
	}
	const base = all.get("record");
	if (base) {
		for (const [k, s] of all) if (k !== "record") all.set(k, {
			...s,
			properties: {
				...base.properties,
				...s.properties
			},
			required: [.../* @__PURE__ */ new Set([...base.required ?? [], ...s.required ?? []])]
		});
	}
	return all;
}
var titleOf = (s, fallback = "سجل") => s?.title ?? fallback;
var pluralOf = (s, fallback = "السجلات") => s?.["x-plural"] ?? s?.title ?? fallback;
/** The word for a value: «معتمد» for approved. */
var nameOf = (s, field, value) => {
	const v = String(value ?? "");
	return s?.properties?.[field]?.["x-names"]?.[v] ?? v;
};
var bodyField = (s) => Object.entries(s?.properties ?? {}).find(([, f]) => f["x-body"])?.[0];
var FORMATS = {
	date: [/^\\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\\d|3[01])$/, "تاريخ مثل 2026-12-26"],
	"date-time": [/^\\d{4}-\\d{2}-\\d{2}(?:[T ]\\d{2}:\\d{2}(?::\\d{2}(?:\\.\\d+)?)?(?:Z|[+-]\\d{2}:?\\d{2})?)?$/, "وقت مثل 2026-12-26T14:30:00Z"],
	uri: [/^(?:https?|mailto):\\S+$/i, "رابط يبدأ بـ https"],
	id: [/^[a-z]+(?:-[a-z0-9]+)+$/, "معرّف سجل"]
};
var KIND = {
	string: "نص",
	number: "رقم",
	integer: "رقم صحيح",
	boolean: "true أو false",
	array: "قائمة",
	object: "مجموعة حقول"
};
var fits$1 = (type, v) => type === "array" ? Array.isArray(v) : type === "object" ? !!v && typeof v === "object" && !Array.isArray(v) : type === "integer" ? Number.isInteger(v) : typeof v === type;
function look(f, v, at, out) {
	if (f.type && !fits$1(f.type, v)) {
		if (f.type === "string" && typeof v === "number") return;
		out.push({
			field: at,
			what: "type",
			text: \`\${f.title ?? at}: المتوقع \${KIND[f.type]}\`
		});
		return;
	}
	if (f.enum && !f.enum.includes(String(v))) out.push({
		field: at,
		what: "choice",
		text: \`\${f.title ?? at}: «\${String(v)}» ليست من القيم المعروفة (\${f.enum.join("، ")})\`
	});
	if (typeof v === "string") {
		const rule = f.format ? FORMATS[f.format] : void 0;
		if (rule && !rule[0].test(v)) out.push({
			field: at,
			what: "format",
			text: \`\${f.title ?? at}: المتوقع \${rule[1]}\`
		});
		if (f.pattern && !new RegExp(f.pattern).test(v)) out.push({
			field: at,
			what: "format",
			text: \`\${f.title ?? at}: «\${v}» لا يوافق الشكل المطلوب\`
		});
	}
	if (typeof v === "number" && (f.minimum !== void 0 && v < f.minimum || f.maximum !== void 0 && v > f.maximum)) out.push({
		field: at,
		what: "range",
		text: \`\${f.title ?? at}: من \${f.minimum} إلى \${f.maximum}\`
	});
	if (Array.isArray(v) && f.items) v.forEach((x, i) => look(f.items, x, \`\${at}.\${i}\`, out));
	if (f.properties && v && typeof v === "object" && !Array.isArray(v)) check(f, v, out, \`\${at}.\`);
}
function check(f, data, out, at = "") {
	for (const k of f.required ?? []) if (data[k] === void 0 || data[k] === null || data[k] === "") out.push({
		field: at + k,
		what: "missing",
		text: \`ينقصه: \${f.properties?.[k]?.title ?? k} (\${k})\`
	});
	for (const [k, v] of Object.entries(data)) {
		const p = f.properties?.[k];
		if (v === null || v === void 0) continue;
		if (p) look(p, v, at + k, out);
		else if (!at) out.push({
			field: k,
			what: "unknown",
			text: \`حقل غير معروف: \${k}\`
		});
	}
}
function faultsOf(s, data) {
	const out = [];
	check(s, data, out);
	return out;
}
// src/core/memory.ts
var strings = (v) => (Array.isArray(v) ? v : v === void 0 || v === null || v === "" ? [] : [v]).filter((x) => typeof x === "string" || typeof x === "number").map(String);
var str = (v) => typeof v === "string" ? v : typeof v === "number" || typeof v === "boolean" ? String(v) : "";
/** A source may be written as a list, as one group, or as plain words. */
function originsOf(v) {
	const one = (x) => {
		if (typeof x === "string" && x.trim()) return /^(owner|agent-[a-z0-9-]+)$/.test(x) ? { who: x } : {
			who: "",
			where: x
		};
		if (!x || typeof x !== "object" || Array.isArray(x)) return void 0;
		const o = x;
		return {
			who: str(o.who),
			...o.where ? { where: str(o.where) } : {},
			...o.quote ? { quote: str(o.quote) } : {},
			...o.date ? { date: str(o.date) } : {}
		};
	};
	return (Array.isArray(v) ? v : [v]).map(one).filter((x) => !!x);
}
var folderOf = (path) => path.split("/").slice(0, -1).join("/");
var isMd = (path) => /\\.(md|markdown)$/i.test(path);
/** One file by itself. The same text always gives the same answer, so it can be kept by the mark of its version. */
function readRecord(f, schemas) {
	if (!isMd(f.path) || /(^|\\/)notes-to-claude\\//.test(f.path)) return void 0;
	const h = readFront(f.text);
	if (!h || !h.data.type && !h.errors.length) return void 0;
	const d = h.data, type = str(d.type), s = schemas.get(type);
	if (!d.id && !(s && !h.errors.length) && !(h.errors.length && /^id:|\\nid:/.test(f.text.slice(0, 600)))) return void 0;
	const title = str(d.title) || str(d.id), main = bodyField(s);
	return {
		id: str(d.id),
		type,
		title,
		path: f.path,
		sha: f.sha,
		data: d,
		body: h.body.trimEnd(),
		line: h.line,
		text: h.body.trim() || (main ? str(d[main]) : "") || str(d.about) || title,
		status: str(d.status),
		certainty: [
			"confirmed",
			"proposed",
			"inferred"
		].includes(str(d.certainty)) ? str(d.certainty) : "",
		source: originsOf(d.source),
		tags: strings(d.tags),
		created: str(d.created).slice(0, 10),
		updated: str(d.updated).slice(0, 10),
		errors: h.errors,
		mended: h.mended
	};
}
/** The ids a record names, field by field, also inside groups and lists. */
function namesIn(s, data, at = "") {
	const out = [];
	for (const [k, f] of Object.entries(s?.properties ?? {})) {
		const v = data[k];
		if (v === void 0 || v === null) continue;
		const as = at || k;
		if (f.format === "id") for (const id of strings(v)) out.push({
			id,
			as
		});
		else if (f.type === "array" && f.items?.format === "id") for (const id of strings(v)) out.push({
			id,
			as
		});
		else if (f.type === "array" && f.items?.properties) {
			for (const x of Array.isArray(v) ? v : []) if (x && typeof x === "object") out.push(...namesIn(f.items, x, as));
		}
		if (f.properties && typeof v === "object" && !Array.isArray(v)) out.push(...namesIn(f, v, as));
	}
	return out;
}
var ID = /^[a-z]+(?:-[a-z0-9]+)+$/;
/** Links in the words: [[id]] or [[id|words]], and ordinary links to the file of another record. */
function linksIn(body) {
	const words = body.replace(/\`\`\`[\\s\\S]*?\`\`\`|\`[^\`\\n]*\`/g, "");
	return {
		ids: [...words.matchAll(/\\[\\[([a-z][a-z0-9-]+)(?:\\|[^\\]\\n]*)?\\]\\]/g)].map((m) => m[1]),
		hrefs: [...words.matchAll(/\\]\\(<?([^)>\\s]+)>?(?:\\s+"[^"]*")?\\)/g)].map((m) => m[1]).filter((h) => !/^[a-z][a-z+.-]*:|^\\/\\/|^#/i.test(h))
	};
}
function reach(from, href) {
	let h = href.split("#")[0];
	try {
		h = decodeURIComponent(h);
	} catch {}
	const at = h.startsWith("/") ? [] : from.split("/").slice(0, -1);
	for (const s of h.split("/")) if (s === "..") at.pop();
	else if (s && s !== ".") at.push(s);
	return at.join("/");
}
var HOMES = /* @__PURE__ */ new Set([
	"project",
	"domain",
	"agent"
]);
/** Puts the files together: who stands in whose folder, what names what, and what is wrong. */
function buildMemory(files, schemas, read = (f) => readRecord(f, schemas)) {
	const records = /* @__PURE__ */ new Map(), byType = /* @__PURE__ */ new Map(), byPath = /* @__PURE__ */ new Map(), names = /* @__PURE__ */ new Map(), docs = [], troubles = [], halves = [];
	for (const f of files) {
		const h = read(f);
		if (!h) {
			docs.push(f);
			continue;
		}
		if (h.errors.length) {
			troubles.push({
				path: f.path,
				line: 1,
				what: "head",
				text: \`بيانات الملف لا تُقرأ: \${h.errors[0]}\`
			});
			docs.push(f);
			continue;
		}
		if (!ID.test(h.id)) {
			troubles.push({
				path: f.path,
				line: 1,
				what: "id",
				text: h.id ? \`المعرّف «\${h.id}» لا يوافق الشكل type-name\` : "لا يوجد معرّف (id)"
			});
			docs.push(f);
			continue;
		}
		if (h.mended) troubles.push({
			path: f.path,
			line: 1,
			what: "quotes",
			text: "في بيانات الملف قيمة فيها نقطتان أو #. ضعها بين علامتي تنصيص حتى تقرأها كل البرامج"
		});
		if (!schemas.has(h.type)) troubles.push({
			path: f.path,
			line: 1,
			what: "type",
			text: \`النوع «\${h.type}» لا يصفه أي ملف في system/schemas\`
		});
		halves.push(h);
	}
	halves.sort((a, b) => a.path.localeCompare(b.path));
	const homes = /* @__PURE__ */ new Map();
	for (const h of halves) if (HOMES.has(h.type) && /(^|\\/)README\\.md$/i.test(h.path)) homes.set(folderOf(h.path), h);
	/** the nearest folder above that belongs to a project, an area or an agent */
	const homeOf = (path, type) => {
		for (let at = folderOf(path); at; at = folderOf(at)) if (homes.get(at)?.type === type) return homes.get(at);
	};
	for (const { errors: _, mended: __, ...h } of halves) {
		const had = records.get(h.id);
		if (had) {
			troubles.push({
				path: h.path,
				line: 1,
				what: "twice",
				text: \`المعرّف \${h.id} مستعمل في \${had.path}\`
			});
			continue;
		}
		const project = h.type === "project" ? h.id : homeOf(h.path, "project")?.id ?? "", area = h.type === "domain" ? void 0 : homeOf(h.path, "domain"), rec = {
			...h,
			project: project || h.type !== "project" && str(h.data.project) || "",
			domains: [.../* @__PURE__ */ new Set([...area ? [area.id] : [], ...strings(h.data.domain)])],
			agent: h.type === "agent" ? h.id : str(h.data.agent) || (homeOf(h.path, "agent")?.id ?? "")
		};
		records.set(rec.id, rec);
		byPath.set(rec.path, rec);
		byType.set(rec.type, [...byType.get(rec.type) ?? [], rec]);
		for (const a of strings(h.data.aliases)) names.set(a, rec.id);
		if (HOMES.has(h.type)) names.set(folderOf(h.path).split("/").at(-1), rec.id);
	}
	const slugs = new Set(files.flatMap((f) => /^projects\\/([^/]+)\\/.+/.exec(f.path)?.[1] ? [/^projects\\/([^/]+)\\//.exec(f.path)[1]] : []));
	for (const s of slugs) if (!homes.has(\`projects/\${s}\`)) troubles.push({
		path: \`projects/\${s}\`,
		line: 1,
		what: "folder",
		text: \`المجلد projects/\${s} بلا README.md يعرّف المشروع\`
	});
	const out = /* @__PURE__ */ new Map(), back = /* @__PURE__ */ new Map(), lost = [];
	const find = (id) => records.has(id) ? id : names.get(id);
	for (const r of records.values()) {
		const had = /* @__PURE__ */ new Set(), tie = (raw, as, sure) => {
			const to = find(raw);
			if (!to) {
				if (sure) lost.push({
					from: r.id,
					to: raw,
					as
				});
				return;
			}
			if (to === r.id || had.has(to)) return;
			had.add(to);
			const t = {
				from: r.id,
				to,
				as
			};
			out.set(r.id, [...out.get(r.id) ?? [], t]);
			back.set(to, [...back.get(to) ?? [], t]);
		};
		for (const n of namesIn(schemas.get(r.type), r.data)) tie(n.id, n.as, true);
		for (const o of r.source) if (o.where && ID.test(o.where)) tie(o.where, "source", false);
		if (ID.test(str(r.data.by))) tie(str(r.data.by), "by", false);
		const l = linksIn(r.body);
		for (const id of l.ids) tie(id, "text", true);
		for (const h of l.hrefs) {
			const p = reach(r.path, h), to = byPath.get(p) ?? byPath.get(\`\${p}/README.md\`);
			if (to) tie(to.id, "text", false);
		}
	}
	return {
		schemas,
		records,
		byType,
		byPath,
		names,
		out,
		back,
		lost,
		docs,
		troubles
	};
}
buildMemory([], /* @__PURE__ */ new Map());
var all = (m, type) => m.byType.get(type) ?? [];
/** Finds a record by its id, by an older name, by the name of its folder, or by its code in a project. */
function lookup(m, word, type) {
	const w = word.trim(), hit = m.records.get(w) ?? m.records.get(m.names.get(w) ?? "") ?? (type ? m.records.get(\`\${type}-\${w}\`) : void 0);
	if (hit && (!type || hit.type === type)) return hit;
	const [p, code] = w.includes(":") ? w.split(":") : ["", w];
	return [...m.records.values()].find((r) => str(r.data.code) === code && (!p || r.project === lookup(m, p, "project")?.id) && (!type || r.type === type));
}
/** The areas above an area, nearest first. */
function above(m, domain) {
	const out = [];
	let at = m.records.get(domain);
	while (at) {
		const folder = folderOf(folderOf(at.path)), up = m.records.get(str(at.data.parent)) ?? m.byPath.get(\`\${folder}/README.md\`);
		if (!up || up.type !== "domain" || out.includes(up.id) || up.id === domain) break;
		out.push(up.id);
		at = up;
	}
	return out;
}
var below = (m, domain) => all(m, "domain").filter((d) => above(m, d.id).includes(domain)).map((d) => d.id);
/** Everything that belongs to a project: what stands in its folder, and what names it. */
var inProject = (m, id) => [...m.records.values()].filter((r) => r.id !== id && (r.project === id || strings(r.data.projects).includes(id)));
var schemaOf = (m, r) => m.schemas.get(r.type);
var dayOf = (r) => r.updated || r.created;
// src/core/work.ts
var moment = (d) => d.toISOString().replace(/\\.\\d+Z$/, "Z");
var later = (now, hours) => moment(new Date(Date.parse(now) + hours * 36e5));
/** Whoever holds the task now, or nobody when the hold has ended. */
var holder = (t, now) => t.status === "claimed" && (!str(t.data.claim_until) || str(t.data.claim_until) > now) ? str(t.data.claimed_by) : "";
function allowed(m, agent, what) {
	const a = m.records.get(agent);
	if (!a || a.type !== "agent") return {
		no: "agent",
		why: "unknown"
	};
	if (a.status !== "registered") return {
		no: "agent",
		why: "paused"
	};
	const may = strings(a.data.may);
	return may.length && !may.includes(what) ? {
		no: "agent",
		why: "may"
	} : void 0;
}
function claim(m, t, c) {
	const not = allowed(m, c.agent, "claim");
	if (not) return not;
	const who = holder(t, c.now);
	if (who && who !== c.agent) return {
		no: "taken",
		by: who,
		until: str(t.data.claim_until)
	};
	if ([
		"done",
		"dropped",
		"review"
	].includes(t.status)) return {
		no: "closed",
		status: t.status
	};
	if (t.data.sensitive === true && t.data.ok !== "given") return { no: "approval" };
	const aim = str(t.data.for);
	if (aim && aim !== c.agent) return {
		no: "reserved",
		for: aim
	};
	return {
		status: "claimed",
		claimed_by: c.agent,
		claimed_at: c.now,
		claim_until: later(c.now, c.hours),
		session: c.session ?? "",
		why_blocked: ""
	};
}
/** Gives the task back, hands it in for review, or says what stops it. */
function settle(m, t, c, how) {
	const who = holder(t, c.now);
	if (who && who !== c.agent) return {
		no: "holder",
		by: who
	};
	if (["done", "dropped"].includes(t.status)) return {
		no: "closed",
		status: t.status
	};
	const free = {
		claimed_by: "",
		claimed_at: "",
		claim_until: ""
	};
	if (how.to === "open") return {
		status: "open",
		...free
	};
	if (how.to === "blocked") return {
		status: "blocked",
		why_blocked: how.why ?? "",
		...free
	};
	const to = how.to === "done" && allowed(m, c.agent, "close") ? "review" : how.to;
	return {
		status: to,
		result: how.result ?? str(t.data.result),
		claim_until: "",
		...to === "done" ? { done_at: c.now.slice(0, 10) } : {}
	};
}
var refused = (x) => "no" in x;
var ORDER = {
	now: 0,
	next: 1,
	later: 2
}, WEIGHT = {
	high: 0,
	normal: 1,
	low: 2
};
var byTurn = (a, b) => (ORDER[str(a.data.when)] ?? 1) - (ORDER[str(b.data.when)] ?? 1) || (WEIGHT[str(a.data.priority)] ?? 1) - (WEIGHT[str(b.data.priority)] ?? 1) || a.created.localeCompare(b.created) || a.id.localeCompare(b.id);
/** What an agent can take now, in the order in which it should be taken. */
function queue(m, now, agent = "", project = "") {
	return all(m, "task").filter((t) => (!project || t.project === project) && (t.status === "open" || t.status === "claimed" && !holder(t, now))).filter((t) => !str(t.data.for) || !agent || str(t.data.for) === agent).sort(byTurn);
}
/** The order in which the owner is asked: what weighs most, then what has waited longest. */
var byWeight = (a, b) => (WEIGHT[str(a.data.priority)] ?? 1) - (WEIGHT[str(b.data.priority)] ?? 1) || dayOf(a).localeCompare(dayOf(b));
/** What still waits for an answer of the owner. A project named: only what belongs to it. */
var openQuestions = (m, project = "") => all(m, "question").filter((q) => q.status === "open" && (!project || q.project === project)).sort(byWeight);
/** What the owner has answered and nobody has acted on yet. An answer reaches an assistant only when it is told of it. */
var answersLeft = (m, project = "") => all(m, "question").filter((q) => q.status === "answered" && (!project || q.project === project)).sort(byWeight);
/** The same for the older notes: answers to the lines of a table stand there, and each file says how far it has come. */
function notesLeft(m, project = "") {
	const home = project ? \`\${folderOf(m.records.get(project)?.path ?? "")}/\` : "";
	return m.docs.filter((f) => f.path.startsWith(home) && /(?:^|\\/)notes-to-claude\\/N-\\d+\\.md$/.test(f.path) && /^status:[ \\t]*(?:new|read|doing)[ \\t]*$/m.test(f.text));
}
/** What the owner thought of and keeps for its time. */
var ideasKept = (m, project = "") => all(m, "idea").filter((r) => r.status === "kept" && (!project || r.project === project || strings(r.data.projects).includes(project)));
var waitingHandoffs = (m, agent = "") => all(m, "handoff").filter((h) => h.status === "waiting" && (!agent || !str(h.data.to) || str(h.data.to) === "any" || str(h.data.to) === agent));
// src/core/agents.ts
var trailer = (body, name) => new RegExp(\`^\${name}:[ \\\\t]*(.+)$\`, "im").exec(body)?.[1]?.trim() ?? "";
/** The accounts of one tool: the owner may have several, and each is an assistant of its own. */
function twinsOf$1(m, id) {
	const root = str(m.records.get(id)?.data.twin) || id;
	return all(m, "agent").filter((r) => r.id === root || str(r.data.twin) === root);
}
/** What only names the tool proves an account while it is the only one. After a second one joined, such a change belongs to nobody known. */
function only(m, id, day) {
	const root = str(m.records.get(id)?.data.twin) || id;
	return twinsOf$1(m, id).some((r) => r.id !== root && r.created.slice(0, 10) <= day.slice(0, 10)) ? "" : root;
}
/** Who made a change: an agent by its line in the message or by its known signature, else the owner by the account, else nobody known. */
function whoDid(m, a, owners) {
	const said = trailer(a.body, "Agent");
	if (said) {
		const id = m.records.has(said) ? said : m.names.get(said) ?? \`agent-\${said}\`;
		if (m.records.get(id)?.type === "agent") return id;
	}
	const words = \`\${a.title}\\n\${a.body}\`.toLowerCase();
	for (const g of all(m, "agent")) if (strings(g.data.signs).some((s) => s && words.includes(s.toLowerCase()))) return only(m, g.id, a.date);
	const names = [a.author, a.login ?? ""].map((n) => n.toLowerCase().trim()).filter(Boolean);
	for (const g of all(m, "agent")) if (strings(g.data.names).some((n) => names.includes(n.toLowerCase()))) return g.id;
	return owners.some((o) => names.includes(o.toLowerCase())) ? "owner" : "";
}
var day = 864e5;
var startOf = (s) => str(s.data.started) || s.created;
var endOf = (s) => str(s.data.ended) || str(s.data.started) || s.created;
function agentsNow(m, acts, owners, now, activeDays = 14) {
	const by = /* @__PURE__ */ new Map();
	for (const a of acts) {
		const w = whoDid(m, a, owners);
		if (w) by.set(w, [...by.get(w) ?? [], a]);
	}
	const moment = now.toISOString();
	return all(m, "agent").map((rec) => {
		const id = rec.id, mine = (by.get(id) ?? []).sort((a, b) => b.date.localeCompare(a.date)), sessions = all(m, "session").filter((s) => str(s.data.agent) === id).sort((a, b) => startOf(b).localeCompare(startOf(a))), reviews = all(m, "review").filter((r) => str(r.data.agent) === id), rated = reviews.map((r) => r.data.rating).filter((n) => typeof n === "number"), reads = sessions.filter((s) => strings(s.data.read).length), last = [mine[0]?.date ?? "", sessions[0] ? endOf(sessions[0]) : ""].sort().at(-1), files = /* @__PURE__ */ new Map();
		for (const a of mine) for (const f of a.files ?? []) files.set(f, (files.get(f) ?? 0) + 1);
		const projects = /* @__PURE__ */ new Set([...strings(rec.data.projects), ...sessions.map((s) => s.project).filter(Boolean)]);
		return {
			rec,
			contact: !last ? "registered" : now.getTime() - Date.parse(last) <= activeDays * day ? "active" : "proven",
			proof: [...mine.slice(0, 1).map((a) => ({
				kind: "change",
				at: a.date,
				ref: a.sha
			})), ...sessions.slice(0, 1).map((s) => ({
				kind: "session",
				at: endOf(s),
				ref: s.id
			}))],
			lastWrite: mine[0]?.date ?? "",
			lastRead: reads[0] ? startOf(reads[0]) : "",
			lastContact: last,
			acts: mine,
			sessions,
			open: sessions.filter((s) => s.status === "open"),
			done: all(m, "task").filter((t) => ["done", "review"].includes(t.status) && str(t.data.claimed_by) === id),
			doing: all(m, "task").filter((t) => holder(t, moment) === id),
			gave: all(m, "handoff").filter((h) => str(h.data.from) === id),
			took: all(m, "handoff").filter((h) => str(h.data.accepted_by) === id),
			issues: all(m, "issue").filter((i) => str(i.data.agent) === id),
			reviews,
			rating: rated.length ? rated.reduce((a, b) => a + b, 0) / rated.length : void 0,
			projects: [...projects],
			files
		};
	});
}
// src/core/config.ts
var MARKER = "system/memory.json";
var SCHEMAS = "system/schemas/";
var DEFAULTS = {
	format: 1,
	name: "الذاكرة المشتركة",
	language: "ar",
	owners: [],
	branch: "main",
	active_days: 14,
	claim_hours: 4,
	stale_days: 30,
	off: []
};
var n = (v, or) => typeof v === "number" && v > 0 ? v : or;
var list$1 = (v) => Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
function readConfig(text) {
	let j = {};
	try {
		const v = JSON.parse(text ?? "{}");
		if (v && typeof v === "object" && !Array.isArray(v)) j = v;
	} catch {}
	return {
		format: n(j.format, DEFAULTS.format),
		name: typeof j.name === "string" && j.name ? j.name : DEFAULTS.name,
		language: typeof j.language === "string" && j.language ? j.language : DEFAULTS.language,
		owners: list$1(j.owners),
		branch: typeof j.branch === "string" && j.branch ? j.branch : DEFAULTS.branch,
		active_days: n(j.active_days, DEFAULTS.active_days),
		claim_hours: n(j.claim_hours, DEFAULTS.claim_hours),
		stale_days: n(j.stale_days, DEFAULTS.stale_days),
		off: list$1(j.off)
	};
}
new Intl.NumberFormat("en-US");
var LOCALE = "ar-u-ca-gregory-nu-latn";
new Intl.DateTimeFormat(LOCALE, {
	day: "numeric",
	month: "long"
});
new Intl.DateTimeFormat(LOCALE, {
	day: "numeric",
	month: "long",
	year: "numeric"
});
new Intl.DateTimeFormat(LOCALE, { weekday: "long" });
new Intl.DateTimeFormat("en-GB", {
	hour: "2-digit",
	minute: "2-digit"
});
/** Spelling without its accidents: hamza, taa marbuta, alef maqsura, marks and tatweel do not change what a word is. */
function plain(s) {
	return s.toLowerCase().replace(/[\\u064B-\\u0652\\u0670\\u0640\\u200c-\\u200f\\u202a-\\u202e\\u2066-\\u2069]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/ؤ/g, "و").replace(/ئ/g, "ي").replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632)).replace(/٪/g, "%");
}
// src/core/text.ts
/** Words as they are compared: spelling without its accidents, and Arabic words without what is glued to them. */
var FRONT = /^(?:وال|بال|كال|فال|ولل|لل|ال)(?=.{2})/, BACK = /(?:يه|هما|كما|ها|هم|كم|نا|ات|ين|ون|ان|ه|ي)$/;
function stem(w) {
	if (!/[\\u0600-\\u06ff]/.test(w)) return w.length > 4 ? w.replace(/(?:ing|ies|es|ed|s)$/, "") : w;
	let s = w.length > 4 ? w.replace(FRONT, "") : w;
	if (s.length > 4) s = s.replace(/^[وفبل](?=.{4})/, "");
	if (s.length > 4) s = s.replace(BACK, "");
	return s;
}
var SMALL = new Set("من في على الى الي عن مع او ثم ان انه انها هو هي هذا هذه ذلك تلك التي الذي الذين ما لا لم لن قد كل بعد قبل عند اذا كما بين حتى غير اي به بها له لها فيه فيها عليه عليها منه منها كان كانت يكون تكون الا بلا دون the a an of to in on for and or is are be with by as at from it its this that not no".split(" "));
var wordsOf = (s) => plain(s).match(/[\\p{L}\\p{N}][\\p{L}\\p{N}_.-]*/gu) ?? [];
var keysOf = (s) => wordsOf(s).filter((w) => w.length > 1 && !SMALL.has(w)).map(stem);
var bagOf = (s) => new Set(keysOf(s));
/** How much two passages say the same: 0 nothing, 1 the same words. */
function alike(a, b) {
	if (!a.size || !b.size) return 0;
	const [x, y] = a.size < b.size ? [a, b] : [b, a];
	let n = 0;
	for (const w of x) if (y.has(w)) n++;
	return 2 * n / (a.size + b.size);
}
/** About how many tokens a passage costs an assistant. Every model counts in its own way, so this is said to be an estimate wherever it is shown. */
function tokensOf(s) {
	let arabic = 0, latin = 0, other = 0;
	for (const c of s) {
		const n = c.codePointAt(0);
		if (n >= 1536 && n <= 1791) arabic++;
		else if (n >= 65 && n <= 90 || n >= 97 && n <= 122) latin++;
		else if (n > 32) other++;
	}
	return Math.ceil(arabic / 2.5 + latin / 3.8 + other / 1.9);
}
var fold = (s) => s.replace(/\\s+/g, " ").trim();
// src/core/find.ts
var made = /* @__PURE__ */ new WeakMap();
var deep = (v) => typeof v === "string" ? v : Array.isArray(v) ? v.map(deep).join(" ") : v && typeof v === "object" ? Object.values(v).map(deep).join(" ") : "";
function rowsOf(m) {
	const had = made.get(m);
	if (had) return had;
	const out = [];
	for (const r of m.records.values()) {
		const { id: _, type: __, title: ___, ...rest } = r.data;
		out.push({
			rec: r,
			path: r.path,
			title: r.title,
			text: r.text === r.title ? "" : r.text,
			line: r.line,
			t: plain(r.title),
			x: plain(r.text),
			k: plain(\`\${r.id} \${r.path} \${deep(rest)}\`)
		});
	}
	for (const f of m.docs) {
		if (!/\\.(md|markdown|txt|csv|json|ya?ml)$/i.test(f.path) || f.text.length > 4e5) continue;
		const title = /^#\\s+(.+)$/m.exec(f.text)?.[1]?.replace(/[*\`]/g, "").trim() || f.path.split("/").at(-1), t = plain(title);
		out.push({
			path: f.path,
			title,
			text: "",
			line: 1,
			t,
			x: "",
			k: plain(f.path)
		});
		if (!/\\.(md|markdown|txt)$/i.test(f.path)) continue;
		let from = 1, part = [];
		const close = (next) => {
			const text = part.join("\\n").trim();
			if (text) out.push({
				path: f.path,
				title,
				text,
				line: from,
				t: "",
				x: plain(text),
				k: t
			});
			part = [];
			from = next;
		};
		f.text.split("\\n").forEach((l, i) => {
			if (/^\\s*$/.test(l) || /^#{1,6}\\s/.test(l) || /^\\s*\\|/.test(l) || part.join("").length > 900) close(i + 1);
			if (!part.length && !l.trim()) return;
			if (!part.length) from = i + 1;
			part.push(l);
		});
		close(0);
	}
	made.set(m, out);
	return out;
}
var madeOf = /* @__PURE__ */ new WeakMap();
function rowsBeside(list) {
	let had = madeOf.get(list);
	if (!had) madeOf.set(list, had = list.map((x) => ({
		more: x,
		path: x.path ?? "",
		title: x.title,
		text: x.text ?? "",
		line: x.line ?? 1,
		t: plain(x.title),
		x: plain(x.text ?? ""),
		k: plain(\`\${x.words ?? ""} \${x.path ?? ""}\`)
	})));
	return had;
}
var within = (d, n) => !(n.from && (!d || d < n.from) || n.to && (!d || d > n.to));
var fits = (r, n) => {
	const c = r.rec, o = r.more;
	if (o) return (!n.types?.length || n.types.includes(o.type)) && (!n.project || o.project === n.project) && !(n.domain || n.certainty || n.tag) && (!n.status || o.status === n.status) && (!n.who || o.who === n.who) && within(o.day ?? "", n);
	if (n.types?.length && !n.types.includes(c?.type ?? "file")) return false;
	if (n.project && !(c ? c.id === n.project || c.project === n.project || strings(c.data.projects).includes(n.project) : false)) return false;
	if (!c) return !(n.domain || n.status || n.certainty || n.who || n.tag || n.from || n.to);
	if (n.domain && !c.domains.includes(n.domain) && c.id !== n.domain) return false;
	if (n.status && c.status !== n.status) return false;
	if (n.certainty && c.certainty !== n.certainty) return false;
	if (n.who && !c.source.some((s) => s.who === n.who) && str(c.data.by) !== n.who) return false;
	if (n.tag && !c.tags.includes(n.tag)) return false;
	return within(dayOf(c), n);
};
function find(m, query, narrow = {}, limit = 60, projectOf, beside = []) {
	const words = wordsOf(query).map((w) => [.../* @__PURE__ */ new Set([w, stem(w)])]), whole = plain(query).trim(), hits = [];
	const near = narrow.project && projectOf ? {
		...narrow,
		project: void 0
	} : void 0, told = new Set(beside.flatMap((x) => x.path && x.line ? [\`\${x.path}:\${x.line}\`] : []));
	for (const r of beside.length ? [...rowsOf(m), ...rowsBeside(beside)] : rowsOf(m)) {
		if (r.rec || r.more || !near ? !fits(r, narrow) : projectOf(r.path) !== narrow.project || !fits(r, near)) continue;
		if (!r.rec && !r.more && !r.t && (!words.length || told.has(\`\${r.path}:\${r.line}\`))) continue;
		let score = !words.length ? 0 : r.rec ? 4 : r.more ? 2.5 : r.t ? 3 : 0;
		for (const forms of words) {
			let best = 0;
			forms.forEach((w, i) => {
				const less = i * .6, at = r.t.indexOf(w);
				if (at >= 0) best = Math.max(best, (at === 0 || /[\\s«(\\-–:/]/.test(r.t[at - 1]) ? 7 : 4) - less);
				const x = r.x.indexOf(w);
				if (x >= 0) best = Math.max(best, (x === 0 || /[\\s«(\\-–:/]/.test(r.x[x - 1]) ? 3 : 1.5) - less);
				if (r.k.includes(w)) best = Math.max(best, 1.2 - less);
			});
			if (!best) {
				score = -1;
				break;
			}
			score += best;
		}
		if (score < 0) continue;
		if (whole && (r.t === whole || /\\d/.test(whole) && \` \${r.k} \`.includes(\` \${whole} \`))) score += 12;
		else if (words.length > 1 && (r.t.includes(whole) || r.x.includes(whole))) score += 5;
		if (words.length && r.rec && [
			"archived",
			"rejected",
			"old",
			"previous",
			"dropped"
		].includes(r.rec.status)) score -= 3;
		hits.push({
			...r.rec ? { rec: r.rec } : {},
			...r.more ? { more: r.more } : {},
			path: r.path,
			title: r.title,
			text: r.text,
			line: r.line,
			score
		});
	}
	const per = /* @__PURE__ */ new Map(), on = (h) => h.rec ? dayOf(h.rec) : h.more?.day ?? "";
	return hits.sort((a, b) => b.score - a.score || on(b).localeCompare(on(a)) || a.path.localeCompare(b.path) || a.line - b.line).filter((h) => {
		if (h.rec || h.more) return true;
		const n = per.get(h.path) ?? 0;
		per.set(h.path, n + 1);
		return n < 3;
	}).slice(0, limit);
}
// src/core/rules.ts
/**
* Which instructions hold for a task, and why. The order is written down for people in system/RULES.md and must stay the same there:
* 1. Only what the owner approved is an instruction. Proposals are shown apart; what is paused, archived or past its day sleeps.
* 2. Strength first: mandatory, then default, then preference. A reference is never an order.
* 3. Two rules on the same topic with different values: a mandatory one wins over everything narrower, unless the owner approved an
*    exception; among defaults, and among preferences, the narrower one wins, then the higher priority, then the newer one.
*/
var LEVELS = [
	"general",
	"domain",
	"project",
	"section",
	"task"
];
var KINDS = [
	"mandatory",
	"default",
	"preference",
	"reference"
];
var kindOf = (r) => KINDS.includes(str(r.data.kind)) ? str(r.data.kind) : "reference";
var levelOf = (r) => r.data.task ? "task" : r.data.section && r.project ? "section" : r.project ? "project" : r.domains.length ? "domain" : "general";
var rank = (r) => LEVELS.indexOf(levelOf(r));
var weight = (r) => typeof r.data.priority === "number" ? r.data.priority : 3;
var isOver = (r, today) => !!str(r.data.until) && str(r.data.until) < today;
/** An instruction in force: approved, not paused, and its last day has not passed. */
var awake = (r, today) => r.status === "approved" && !isOver(r, today);
var wanted = (r, t) => {
	const o = strings(r.data.outputs);
	return !o.length || !t.outputs?.length || o.some((x) => t.outputs.includes(x));
};
/** The areas a task touches, with those above and below them: a rule on design also holds for icons. */
function areasOf(m, t) {
	const own = t.domains?.length ? t.domains : strings(m.records.get(t.project ?? "")?.data.domain);
	return new Set(own.flatMap((d) => [
		d,
		...above(m, d),
		...below(m, d)
	]));
}
/** Whether the place of a rule or an exception holds the task. \`loose\` leaves out what only narrows the subject. */
function covers(r, t, areas) {
	if (r.project && r.project !== t.project && !strings(r.data.projects).includes(t.project ?? "")) return false;
	if (r.data.section && str(r.data.section) !== t.section) return false;
	if (r.data.task && str(r.data.task) !== t.task) return false;
	if (r.domains.length && !r.domains.some((d) => areas.has(d))) return !!r.project && !t.domains?.length;
	return true;
}
var WHY = {
	general: "قاعدة عامة",
	domain: "من المجال",
	project: "من المشروع",
	section: "من قسم المشروع",
	task: "من المهمة نفسها"
};
var stronger = (a, b) => KINDS.indexOf(kindOf(a)) - KINDS.indexOf(kindOf(b));
/** Which of two rules on one topic counts, and what decided it. */
function between(a, b) {
	const s = stronger(a, b);
	if (s) return s < 0 ? {
		first: a,
		second: b,
		how: "stronger",
		sure: true
	} : {
		first: b,
		second: a,
		how: "stronger",
		sure: true
	};
	const l = rank(a) - rank(b);
	if (l) {
		const wide = kindOf(a) === "mandatory", first = l < 0 === wide ? a : b;
		return {
			first,
			second: first === a ? b : a,
			how: wide ? "stronger" : "narrower",
			sure: !wide
		};
	}
	const p = weight(b) - weight(a);
	if (p) return p < 0 ? {
		first: a,
		second: b,
		how: "priority",
		sure: true
	} : {
		first: b,
		second: a,
		how: "priority",
		sure: true
	};
	const first = dayOf(a) >= dayOf(b) ? a : b;
	return {
		first,
		second: first === a ? b : a,
		how: "newer",
		sure: false
	};
}
function rulesFor(m, t) {
	const areas = areasOf(m, t), here = all(m, "rule").filter((r) => covers(r, t, areas) && wanted(r, t)), over = [], clashes = [], offered = here.filter((r) => r.status === "proposed" && !isOver(r, t.today)), references = here.filter((r) => awake(r, t.today) && kindOf(r) === "reference");
	let live = here.filter((r) => awake(r, t.today) && kindOf(r) !== "reference");
	const drop = (rule, by, how) => {
		over.push({
			rule,
			by,
			how
		});
		live = live.filter((r) => r !== rule);
	};
	for (const x of all(m, "exception")) {
		if (!awake(x, t.today) || !covers(x, t, areas)) continue;
		const r = live.find((y) => y.id === str(x.data.rule));
		if (r) drop(r, x, "exception");
	}
	for (const r of [...live]) for (const id of strings(r.data.replaces)) {
		const old = live.find((y) => y.id === id);
		if (old && live.includes(r) && (kindOf(old) !== "mandatory" || rank(r) <= rank(old))) drop(old, r, "replaced");
	}
	const topics = /* @__PURE__ */ new Map();
	for (const r of live) {
		const k = str(r.data.topic);
		if (k && str(r.data.value)) topics.set(k, [...topics.get(k) ?? [], r]);
	}
	for (const [topic, list] of topics) {
		let best = list[0];
		for (const r of list.slice(1)) {
			const same = str(best.data.value) === str(r.data.value), w = between(best, r);
			if (!same && !w.sure) clashes.push({
				a: w.first,
				b: w.second,
				topic,
				how: w.how === "stronger" ? "exception" : "undecided"
			});
			drop(w.second, w.first, same ? "same" : w.how);
			best = w.first;
		}
	}
	return {
		holds: live.map((rule) => ({
			rule,
			level: levelOf(rule),
			kind: kindOf(rule),
			why: WHY[levelOf(rule)]
		})).sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || weight(b.rule) - weight(a.rule) || LEVELS.indexOf(b.level) - LEVELS.indexOf(a.level) || a.rule.id.localeCompare(b.rule.id)),
		over,
		offered,
		references,
		clashes
	};
}
/** The projects a rule reaches. */
function reachOf(m, r, today) {
	const x = all(m, "exception").filter((e) => awake(e, today) && str(e.data.rule) === r.id && !e.data.section && !e.data.task);
	return all(m, "project").filter((p) => {
		if (x.some((e) => e.project === p.id)) return false;
		if (r.project) return r.project === p.id || strings(r.data.projects).includes(p.id);
		if (!r.domains.length) return true;
		const areas = areasOf(m, {
			project: p.id,
			today
		});
		return r.domains.some((d) => areas.has(d));
	});
}
var meet = (a, b) => !a.length || !b.length || a.some((x) => b.includes(x));
/** Rules that cannot both be followed somewhere, and that no exception and no order of precedence settles beyond doubt. */
function clashesOf(m, today) {
	const topics = /* @__PURE__ */ new Map(), out = [];
	for (const r of all(m, "rule")) if (awake(r, today) && kindOf(r) !== "reference" && str(r.data.topic) && str(r.data.value)) topics.set(str(r.data.topic), [...topics.get(str(r.data.topic)) ?? [], r]);
	for (const [topic, list] of topics) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
		const a = list[i], b = list[j];
		if (str(a.data.value) === str(b.data.value) || !meet(strings(a.data.outputs), strings(b.data.outputs))) continue;
		if (strings(a.data.replaces).includes(b.id) || strings(b.data.replaces).includes(a.id)) continue;
		const w = between(a, b);
		if (w.sure) continue;
		const reachB = new Set(reachOf(m, b, today).map((p) => p.id)), both = reachOf(m, a, today).some((p) => reachB.has(p.id));
		const near = !a.project && !b.project && (!a.domains.length || !b.domains.length || a.domains.some((d) => b.domains.includes(d)));
		if ((both || near) && (!a.data.section || !b.data.section || a.data.section === b.data.section)) out.push({
			a: w.first,
			b: w.second,
			topic,
			how: w.how === "stronger" ? "exception" : "undecided"
		});
	}
	return out;
}
/** Records of one kind that say the same thing in nearly the same words, or point to the same address. */
function twinsOf(m, types = [
	"rule",
	"lesson",
	"idea",
	"resource",
	"note",
	"pattern"
], least = .7) {
	const out = [];
	for (const type of types) {
		const list = all(m, type).filter((r) => ![
			"archived",
			"rejected",
			"old"
		].includes(r.status)), bags = list.map((r) => bagOf(\`\${r.title} \${r.text === r.title ? "" : r.text}\`)), where = /* @__PURE__ */ new Map();
		bags.forEach((b, i) => b.forEach((w) => where.set(w, [...where.get(w) ?? [], i])));
		for (let i = 0; i < list.length; i++) {
			const near = /* @__PURE__ */ new Map();
			for (const w of bags[i]) {
				const at = where.get(w);
				if (at.length <= Math.max(12, list.length / 4)) {
					for (const j of at) if (j > i) near.set(j, (near.get(j) ?? 0) + 1);
				}
			}
			const url = str(list[i].data.url).replace(/\\/$/, "");
			for (let j = i + 1; j < list.length; j++) if (url && url === str(list[j].data.url).replace(/\\/$/, "")) out.push({
				a: list[i],
				b: list[j],
				same: 1
			});
			else if (near.has(j)) {
				const s = alike(bags[i], bags[j]);
				if (s >= least && Math.min(bags[i].size, bags[j].size) > 2) out.push({
					a: list[i],
					b: list[j],
					same: s
				});
			}
		}
	}
	return out.sort((x, y) => y.same - x.same);
}
// src/core/tokens.ts
var word = (v) => typeof v === "string" ? v : typeof v === "number" || typeof v === "boolean" ? String(v) : Array.isArray(v) ? v.map(word).join(", ") : v && typeof v === "object" ? "value" in v && "unit" in v ? \`\${word(v.value)}\${word(v.unit)}\` : Object.entries(v).map(([k, x]) => \`\${k} \${word(x)}\`).join("، ") : "";
function tokensIn(json) {
	let root;
	try {
		root = JSON.parse(json);
	} catch {
		return [];
	}
	const out = [], walk = (v, name, type) => {
		if (!v || typeof v !== "object" || Array.isArray(v)) return;
		const g = v, own = typeof g.$type === "string" ? g.$type : type;
		if ("$value" in g) {
			out.push({
				name: name.join("."),
				type: own,
				value: word(g.$value),
				note: typeof g.$description === "string" ? g.$description : ""
			});
			return;
		}
		for (const [k, x] of Object.entries(g)) if (!k.startsWith("$")) walk(x, [...name, k], own);
	};
	walk(root, [], "");
	const by = new Map(out.map((t) => [t.name, t.value]));
	const real = (v, deep = 0) => deep > 6 ? v : v.replace(/\\{([^{}]+)\\}/g, (all, n) => by.has(n) ? real(by.get(n), deep + 1) : all);
	return out.map((t) => ({
		...t,
		value: real(t.value)
	}));
}
/** The values of an identity in a few lines, for a context. */
function tell(ts) {
	const groups = /* @__PURE__ */ new Map();
	for (const t of ts) {
		const g = t.name.split(".")[0];
		groups.set(g, [...groups.get(g) ?? [], t]);
	}
	return [...groups].map(([g, list]) => \`\${g}: \${list.map((t) => \`\${t.name.split(".").slice(1).join(".") || t.name} \${t.value}\${t.note ? \` (\${t.note})\` : ""}\`).join("؛ ")}\`);
}
// src/core/context.ts
var TITLES = {
	project: "المشروع",
	rules: "التعليمات",
	identity: "الهوية البصرية",
	decisions: "قرارات سابقة",
	avoid: "ما يجب تجنبه",
	liked: "ما أعجب صاحب المشروع",
	state: "أين وصل العمل",
	knowledge: "معرفة تفيد في المهمة",
	files: "ملفات لها علاقة",
	back: "بعد العمل"
};
var list = (label, xs) => xs.length ? \`\${label}: \${xs.map(fold).join("؛ ")}\` : "";
var lines = (...xs) => xs.filter(Boolean).join("\\n");
var cut = (s, n) => {
	const t = fold(s);
	return t.length <= n ? t : \`\${t.slice(0, t.lastIndexOf(" ", n) > n * .6 ? t.lastIndexOf(" ", n) : n)}…\`;
};
var mark = (r) => \`\\\`\${r.id}\\\`\`;
/** One record in one line: its title, what it says when that is more, and the name to ask for it by. */
var line$1 = (r, more = "") => {
	const t = r.text === r.title || fold(r.text).startsWith(fold(r.title)) ? "" : fold(r.text);
	return \`- \${t ? \`**\${fold(r.title)}.** \${cut(t, 700)}\` : cut(r.text, 700)}\${more ? \` \${more}\` : ""} \${mark(r)}\`;
};
var VISUAL = /* @__PURE__ */ new Set([
	"app",
	"website",
	"report",
	"slides",
	"map",
	"chart"
]);
function contextFor(m, ask) {
	const budget = ask.budget ?? 6e3, project = ask.project ? lookup(m, ask.project, "project") : void 0, task = ask.task ? lookup(m, ask.task, "task") : void 0, words = [ask.words ?? "", task ? \`\${task.title} \${task.text}\` : ""].join(" "), keys = new Set(keysOf(words)), given = strings(ask.domains).map((d) => lookup(m, d, "domain")?.id ?? d), guessed = given.length ? [] : all(m, "domain").filter((d) => [d.title, ...strings(d.data.words)].some((w) => keysOf(w).length > 0 && keysOf(w).every((k) => keys.has(k)))).map((d) => d.id), target = {
		today: ask.today,
		...project ? { project: project.id } : {},
		...ask.section ? { section: ask.section } : {},
		...task ? { task: task.id } : {},
		domains: [.../* @__PURE__ */ new Set([
			...given,
			...guessed,
			...task?.domains ?? []
		])],
		...ask.outputs?.length ? { outputs: ask.outputs } : {}
	}, areas = areasOf(m, target), ruling = rulesFor(m, target), own = project ? inProject(m, project.id) : [];
	const parts = [], ids = /* @__PURE__ */ new Set();
	const near = (r) => {
		let s = 0;
		if (r.domains.some((d) => areas.has(d))) s += 3;
		const outs = [...strings(r.data.outputs), str(r.data.kind)];
		if (ask.outputs?.some((o) => outs.includes(o))) s += 2;
		if (ask.section && str(r.data.section) === ask.section) s += 5;
		if (keys.size) {
			const own = new Set(keysOf(\`\${r.title} \${r.title} \${r.text} \${r.tags.join(" ")}\`));
			let n = 0;
			for (const k of keys) if (own.has(k)) n++;
			s += Math.min(6, 6 * n / Math.min(keys.size, 6));
		}
		if (task && (m.out.get(task.id) ?? []).some((t) => t.to === r.id)) s += 8;
		const age = dayOf(r) ? (Date.parse(ask.today) - Date.parse(dayOf(r))) / 864e5 : 400;
		return s + Math.max(0, 1.5 - age / 120);
	};
	const add = (key, items, say) => {
		const x = items.filter((i) => !!i && !(i.rec && ids.has(i.rec.id)));
		for (const i of x) if (i.rec) ids.add(i.rec.id);
		if (x.length) parts.push({
			key,
			title: TITLES[key],
			...say ? { say } : {},
			items: x
		});
	};
	const item = (rec, text, must = false, score = near(rec)) => ({
		id: rec.id,
		rec,
		text,
		tokens: tokensOf(text),
		must,
		score
	});
	const plainItem = (id, text, must = false, score = 1) => ({
		id,
		text,
		tokens: tokensOf(text),
		must,
		score
	});
	if (project) {
		const d = project.data, tools = (Array.isArray(d.tools) ? d.tools : []).map((t) => \`\${str(t.title)} \${str(t.url)}\`), repos = (Array.isArray(d.repos) ? d.repos : []).map((t) => \`\${str(t.full)}\${t.role ? \` (\${str(t.role)})\` : ""}\`);
		add("project", [item(project, lines(\`**\${project.title}** \${mark(project)}: \${fold(str(d.about))}\`, list("الأهداف", strings(d.goals)), lines(\`الحالة: \${nameOf(m.schemas.get("project"), "status", project.status)}\${d.stage ? \`. \${fold(str(d.stage))}\` : ""}\`), d.next ? \`الخطوة التالية: \${fold(str(d.next))}\` : "", list("المستودعات", repos), list("الأدوات", tools)), true)]);
		if (task) add("state", [item(task, lines(\`**المهمة:** \${fold(task.title)} \${mark(task)}\`, task.text === task.title ? "" : fold(task.text), \`حالتها: \${nameOf(m.schemas.get("task"), "status", task.status)}\`), true)]);
	}
	const NAMES = {
		mandatory: "إلزامي",
		default: "افتراضي",
		preference: "تفضيل",
		reference: "مرجع"
	};
	add("rules", [
		...ruling.holds.map((h) => item(h.rule, line$1(h.rule, \`[\${NAMES[h.kind]}، \${h.why}]\`), h.kind !== "preference", near(h.rule) + 4)),
		...ruling.over.filter((o) => o.how === "exception").map((o) => item(o.by, \`- استثناء معتمد: \${fold(o.by.title)}. لا تعمل هنا بالقاعدة \${mark(o.rule)} \${mark(o.by)}\`, true)),
		...ruling.references.map((r) => item(r, line$1(r, "[مرجع، ليس أمرًا]"))),
		...ruling.offered.map((r) => item(r, line$1(r, "[مقترح لم يعتمده صاحب الذاكرة، ليس أمرًا]"), false, near(r) - 1))
	], "الإلزامي لا يُتجاوز إلا باستثناء معتمد. الافتراضي يُعمل به ما لم تقل المهمة غيره. التفضيل يُراعى عند الإمكان.");
	const visual = areas.has("domain-design") || !!ask.outputs?.some((o) => VISUAL.has(o)), identity = project && lookup(m, str(project.data.identity), "identity");
	if (visual && identity) {
		const file = reach(identity.path, str(identity.data.tokens) || "tokens.json"), json = ask.read?.(file), told = json ? tell(tokensIn(json)) : [];
		add("identity", [item(identity, lines(\`**\${fold(identity.title)}** \${mark(identity)}: \${cut(identity.text, 900)}\`, list("تصلح في", strings(identity.data.good_for)), list("لا تصلح في", strings(identity.data.not_for)), list("Figma", strings(identity.data.figma)), json ? \`القيم كاملة في \${file}\` : ""), true), ...told.map((t, i) => plainItem(\`\${identity.id}#\${i}\`, \`- \${t}\`, false, 7 - i * .4))]);
	}
	const live = (r) => ![
		"archived",
		"old",
		"dropped"
	].includes(r.status) && !isOver(r, ask.today), mine = (r) => !r.project || own.includes(r), scoped = (type) => all(m, type).filter((r) => live(r) && mine(r) && (r.project ? true : r.domains.some((d) => areas.has(d)) || !r.domains.length));
	add("decisions", scoped("decision").filter((r) => r.status === "approved" || r.status === "applied").map((r) => item(r, line$1(r, \`\${r.status === "applied" ? "[يُعمل به، ولم يعتمده صاحب الذاكرة بعد] " : ""}\${r.data.reason ? \`السبب: \${cut(str(r.data.reason), 300)}\` : ""}\`.trim()))));
	const show = visual ? all(m, "showcase").filter(live) : [], kin = (r) => near(r) + (project && r.data.project === project.id ? 4 : 0);
	add("avoid", [
		...scoped("decision").filter((r) => r.status === "rejected").map((r) => item(r, line$1(r, \`[رُفض]\${r.data.reason ? \` السبب: \${cut(str(r.data.reason), 260)}\` : ""}\`), false, near(r) + 1)),
		...show.filter((r) => r.data.verdict === "rejected").map((r) => item(r, \`- لم يعجبه: \${fold(r.title)}.\${r.data.words ? \` قال: «\${cut(str(r.data.words), 260)}»\` : ""} \${list("المشاكل", strings(r.data.problems))} \${mark(r)}\`, false, kin(r) + 1)),
		...scoped("lesson").map((r) => item(r, line$1(r, r.data.avoid ? \`تجنّب: \${cut(str(r.data.avoid), 260)}\` : ""), false, near(r) + 1)),
		...scoped("issue").filter((r) => r.status === "open").map((r) => item(r, line$1(r, "[مشكلة لم تُحل]"))),
		...scoped("idea").filter((r) => r.status === "rejected").map((r) => item(r, line$1(r, \`[فكرة مرفوضة]\${r.data.why_rejected ? \` السبب: \${cut(str(r.data.why_rejected), 200)}\` : ""}\`), false, near(r) - 1))
	]);
	add("liked", [...show.filter((r) => r.data.verdict !== "rejected").map((r) => item(r, \`- \${fold(r.title)}.\${r.data.words ? \` قال: «\${cut(str(r.data.words), 260)}»\` : ""} \${list("الأسباب", strings(r.data.reasons))} \${mark(r)}\`, false, kin(r))), ...(visual ? all(m, "pattern").filter((r) => live(r) && Number(r.data.rating ?? 3) >= 3) : []).map((r) => item(r, line$1(r, list("يُستعمل", strings(r.data.good_for))), false, near(r) - 1))]);
	if (project) {
		const of = (type) => own.filter((r) => r.type === type), when = (r) => str(r.data.ended) || str(r.data.started) || r.created, sessions = of("session").sort((a, b) => when(b).localeCompare(when(a))), state = [
			...of("handoff").filter((r) => r.status === "waiting").map((r) => item(r, lines(\`- تسليم ينتظر من يستلمه: \${fold(r.title)} \${mark(r)}\`, list("  بقي", strings(r.data.left)), list("  انتبه إلى", strings(r.data.beware))), true)),
			...sessions.slice(0, 3).map((r, i) => item(r, lines(\`- جلسة \${when(r).slice(0, 10)}: \${fold(r.title)} \${mark(r)}\`, list("  أُنجز", strings(r.data.did)), list("  بقي", strings(r.data.left)), list("  التالي", strings(r.data.next))), i === 0, 6 - i * 2)),
			...of("task").filter((r) => [
				"open",
				"claimed",
				"blocked",
				"review"
			].includes(r.status) && r !== task).map((r) => item(r, line$1(r, \`[مهمة، \${nameOf(m.schemas.get("task"), "status", r.status)}]\`), false, near(r) + (r.data.when === "now" ? 3 : 0))),
			...of("question").filter((r) => r.status === "open").map((r) => item(r, line$1(r, \`[سؤال ينتظر صاحب المشروع]\${r.data.interim ? \` يُعمل مؤقتًا بهذا: \${cut(str(r.data.interim), 240)}\` : ""}\`), false, near(r) + 1))
		];
		const desk = \`\${folderOf(project.path)}/notes-to-claude/\`, told = notesLeft(m, project.id), board = m.docs.find((f) => f.path === \`\${desk}references.md\`);
		if (told.length) state.unshift(plainItem(desk, lines("- كلام صاحب المشروع الذي لم يُنفذ بعد، ومنه أجوبته عن الأسئلة. اقرأه قبل أن تبدأ:", ...told.map((f) => \`  - \${f.path}\`)), true, 9));
		if (board && visual) state.unshift(plainItem(board.path, \`- المراجع البصرية التي اختارها صاحب المشروع، وكلامه عن كل واحد: \${board.path}\`, true, 9));
		state.push(...ideasKept(m, project.id).map((r) => {
			const when = fold(str(r.data.when)), words = r.text === r.title ? "" : \` \${cut(r.text, 300)}\`;
			return when ? item(r, \`- فكرة محفوظة لوقتها: \${fold(r.title)}.\${words} وقتها: \${when}. \${r.data.then === "do" ? "حين يصل العمل إليه نفّذها من نفسك، وأخبره بذلك." : "حين يصل العمل إليه ذكّره بها، ولا تنفذها قبل أن يوافق."} \${mark(r)}\`, true) : item(r, \`- فكرة يبدأ بها صاحب المشروع حين يريد، فلا تنفذها من نفسك: \${fold(r.title)}.\${words} \${mark(r)}\`, false, near(r));
		}));
		state.unshift(...answersLeft(m, project.id).map((r) => item(r, \`- أجاب عن «\${fold(r.title)}»: «\${cut(str(r.data.answer), 400)}». لم يُنفّذ بعد، فابدأ به \${mark(r)}\`, true, 10)));
		const had = parts.find((p) => p.key === "state");
		if (had) {
			had.items.push(...state);
			for (const s of state) if (s.rec) ids.add(s.rec.id);
		} else add("state", state);
	}
	add("knowledge", [...scoped("note"), ...scoped("resource")].filter((r) => near(r) >= 3 || r.project).map((r) => item(r, line$1(r, r.data.url ? str(r.data.url) : ""), false, near(r) - .5)));
	if (project) {
		const at = \`\${folderOf(project.path)}/\`, here = m.docs.filter((f) => f.path.startsWith(at)), only = {
			...m,
			docs: here,
			records: /* @__PURE__ */ new Map()
		}, told = /* @__PURE__ */ new Map();
		for (const k of [...keys].filter((k) => k.length > 2).slice(0, 8)) {
			const seen = /* @__PURE__ */ new Set();
			for (const h of find(only, k, {}, 40)) if (!seen.has(h.path)) {
				seen.add(h.path);
				told.set(h.path, (told.get(h.path) ?? 0) + Math.min(h.score, 10));
			}
		}
		const paths = [...told].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 7).map(([p]) => p), first = here.filter((f) => /(start_here|handoff|current_status|open_questions|decisions)\\.md$/i.test(f.path) && !paths.includes(f.path)).sort((a, b) => a.path.split("/").length - b.path.split("/").length).slice(0, 5).map((f) => f.path);
		add("files", [...paths, ...first].slice(0, 10).map((p, i) => plainItem(p, \`- \${p}\`, false, 3 - i * .2)), "لم يُنقل محتواها إلى هنا. افتح منها ما تحتاج إليه.");
	}
	add("back", [plainItem("back", lines("- ما يحتاج جواب صاحب الذاكرة اسأله عنه في المحادثة أولًا: سؤال واحد في المرة، والأهم أولًا، ومعه ما ستمضي به إلى أن يجيب. ما لم يجب عنه يُسجَّل سؤالًا.", "- اكتب كل قرار أو درس في ملف مستقل كما يصف AGENTS.md، ومعه مصدره.", "- ما تستنتجه أنت يُكتب مقترحًا (status: proposed) ولا يُعتمد إلا من صاحب الذاكرة.", "- في نهاية العمل اكتب ملف الجلسة: ما أُنجز، وما بقي، والتالي، والقواعد التي عملت بها."), true)]);
	let spent = 60 + parts.reduce((n, p) => n + 14 + tokensOf(p.say ?? "") + p.items.reduce((k, i) => k + (i.must ? i.tokens : 0), 0), 0);
	const keep = /* @__PURE__ */ new Set(), left = [], turn = parts.flatMap((p) => p.items.filter((x) => !x.must).sort((a, b) => b.score - a.score).map((i, n) => ({
		i,
		at: i.score - n * .15
	})));
	for (const { i } of turn.sort((a, b) => b.at - a.at)) if (spent + i.tokens <= budget) {
		keep.add(i);
		spent += i.tokens;
	} else left.push(i);
	const shown = parts.map((p) => ({
		...p,
		items: p.items.filter((i) => i.must || keep.has(i))
	})).filter((p) => p.items.length);
	const about = [...new Set(target.domains)].map((d) => m.records.get(d)?.title ?? d);
	const text = [
		\`# سياق العمل\${project ? \`: \${project.title}\` : ""}\`,
		lines(\`جُمع في \${ask.today}\${ask.at ? \` من الإصدار \${ask.at.slice(0, 7)}\` : ""} من الذاكرة المشتركة.\${about.length ? \` المجالات: \${about.join("، ")}.\` : ""}\`, ask.words?.trim() ? \`المطلوب: \${ask.words.trim()}\` : ""),
		...shown.map((p) => \`## \${p.title}\\n\\n\${p.say ? \`\${p.say}\\n\\n\` : ""}\${p.items.map((i) => i.text).join("\\n")}\`),
		left.length ? \`## لم يتسع له السياق\\n\\n\${left.slice(0, 40).map((i) => \`- \${i.rec ? \`\${fold(i.rec.title)} \${mark(i.rec)}\` : i.text.replace(/^- /, "")}\`).join("\\n")}\${left.length > 40 ? \`\\n- و\${left.length - 40} غيرها\` : ""}\` : ""
	].filter(Boolean).join("\\n\\n");
	return {
		parts: shown,
		tokens: tokensOf(text),
		budget,
		left,
		ruling,
		text: \`\${text}\\n\`,
		given: shown.flatMap((p) => p.items.flatMap((i) => i.rec ? [i.rec.id] : []))
	};
}
// src/core/make.ts
var ROOTS = {
	project: "projects",
	domain: "knowledge",
	agent: "agents",
	inbox: "inbox",
	resource: "resources"
};
/** How an Arabic letter is written in Latin ones. Short vowels are not written in Arabic, so they are missing here too. */
var LATIN = Object.fromEntries("ا:a أ:a إ:i آ:a ء: ؤ:u ئ:i ب:b ت:t ث:th ج:j ح:h خ:kh د:d ذ:dh ر:r ز:z س:s ش:sh ص:s ض:d ط:t ظ:z ع:a غ:gh ف:f ق:q ك:k ل:l م:m ن:n ه:h ة:a ى:a".split(" ").map((x) => x.split(":")));
var LONG = "اأإآوىية";
/** «سوق الحي» becomes suq al hi: a name that somebody who reads the list of files can still make out. */
function latin(word) {
	const w = word.replace(/^(و|ب|ك|ف)?ال(?=.{2})/, (_, p) => \`\${p ? \`\${LATIN[p] ?? "w"}-\` : ""}al-\`);
	let out = "";
	for (let i = 0; i < w.length; i++) {
		const c = w[i];
		if (c !== "و" && c !== "ي") {
			out += LATIN[c] ?? c;
			continue;
		}
		const alone = !/[a-z]$/.test(out) || /[aiu]$/.test(out) || LONG.includes(w[i + 1] ?? "-");
		out += c === "و" ? alone ? "w" : "u" : alone ? "y" : "i";
	}
	return out;
}
var SLUG = 48;
/** Words of a title that can stand in the name of a file. */
function slugOf(s) {
	const all = s.normalize("NFKD").replace(/\\p{L}\\p{M}+/gu, (x) => x.replace(/[^\\p{L}\\u0653-\\u0655]/gu, "").normalize("NFC")).replace(/[\\p{M}ـ]/gu, "").replace(/[٠-٩۰-۹]/g, (d) => String(d.charCodeAt(0) & 15)).toLowerCase().replace(/[ء-ي]+/g, latin).replace(/a{3,}/g, "aa").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
	if (all.length <= SLUG) return all;
	const cut = all.slice(0, 49), end = cut.lastIndexOf("-");
	return cut.slice(0, end > SLUG / 2 ? end : SLUG);
}
var LETTERS = "abcdefghjkmnpqrstuvwxyz23456789";
var chance = (n, random = Math.random) => Array.from({ length: n }, () => LETTERS[Math.floor(random() * 31)]).join("");
/** A name for what has no words of its own: the day, and four signs by chance. */
function newId(type, today, taken, random) {
	for (;;) {
		const id = \`\${type}-\${today.slice(2, 4)}\${today.slice(5, 7)}\${today.slice(8, 10)}-\${chance(4, random)}\`;
		if (!taken(id)) return id;
	}
}
/** The folder in which a record of this kind stands. */
function placeFor(m, s, spot) {
	const type = s.$id, own = s["x-folder"] ?? \`\${type}s\`, home = (id) => id ? m.records.get(id) : void 0;
	if (s["x-place"] === "root") return own;
	if (s["x-place"] === "agent") return \`\${folderOf(home(spot.agent)?.path ?? "agents/unknown/README.md")}/\${own}\`;
	const p = home(spot.project), d = home(spot.domain);
	if (p) return \`\${folderOf(p.path)}/\${own}\`;
	if (s["x-place"] === "project") return spot.agent && home(spot.agent) ? \`\${folderOf(home(spot.agent).path)}/\${own}\` : own;
	if (d) return \`\${folderOf(d.path)}/\${own}\`;
	return ROOTS[type] ?? (type === "rule" || type === "exception" ? \`profile/\${own}\` : \`knowledge/\${own}\`);
}
/** Writes a record of any kind from its values. Its main words go to the body of the file. */
function draft(m, type, values, w) {
	const s = m.schemas.get(type);
	if (!s) throw new Error(\`no such kind of record: \${type}\`);
	const main = bodyField(s), spot = w.spot ?? {}, taken = (id) => m.records.has(id) || m.names.has(id), inFolder = !!s["x-file"];
	let id = w.id ?? "";
	if (!id) {
		const slug = w.slug ?? slugOf(str(values.title));
		id = w.slug || slug.length > 2 && slug !== "readme" ? \`\${type}-\${slug}\` : newId(type, w.today, taken, w.random);
		if (!w.slug || inFolder) for (const plain = id; taken(id);) id = \`\${plain}-\${chance(3, w.random)}\`;
	}
	const name = id.slice(type.length + 1), place = placeFor(m, s, spot), path = inFolder ? \`\${place}/\${name}/\${s["x-file"]}\` : \`\${place}/\${type === "session" ? \`\${w.today}-\` : ""}\${name}.md\`;
	const defaults = {};
	if (type === "project" && (values.status ?? "active") === "active") defaults.started = w.today;
	for (const [k, f] of Object.entries(s.properties ?? {})) if (f.default !== void 0) defaults[k] = f.default;
	const words = main ? str(values[main]) : "", area = spot.domain && !spot.project && s["x-place"] !== "root" ? void 0 : spot.domain, data = {
		id,
		type,
		...defaults,
		...values,
		...area && !values.domain ? { domain: area } : {},
		by: values.by ?? w.by,
		created: values.created ?? w.today,
		...s["x-place"] === "root" && spot.project && s.properties?.project && !values.project ? { project: spot.project } : {}
	};
	if (main) delete data[main];
	return {
		id,
		path,
		data: trim(data),
		text: writeFront(ordered(s, data), words),
		faults: faultsOf(s, {
			...trim(data),
			...main && words ? { [main]: words } : {}
		})
	};
}
/** The names every record begins with, then those of its kind, then where it came from. */
function ordered(s, d) {
	const last = [
		"certainty",
		"source",
		"by",
		"domain",
		"projects",
		"links",
		"tags",
		"pictures",
		"urls",
		"aliases",
		"created",
		"updated",
		"check_by"
	], own = Object.keys(s.properties ?? {}).filter((k) => !last.includes(k) && ![
		"id",
		"type",
		"title"
	].includes(k)), out = {};
	for (const k of [
		"id",
		"type",
		"title",
		...own,
		...Object.keys(d).filter((k) => !last.includes(k)),
		...last
	]) if (k in d && !(k in out)) out[k] = d[k];
	return out;
}
/** The file of a record with other values. What was not named stays, also remarks and the order of the names. */
function edited(s, src, values, today) {
	const main = bodyField(s), { ...change } = values, words = main && main in change ? str(change[main]) : void 0;
	if (main) delete change[main];
	if (s?.$id === "project") {
		const had = readFront(src)?.data ?? {};
		if (change.status === "active" && had.status === "idea" && !had.started && !change.started) change.started = today;
		if (change.status === "done" && had.status !== "done" && !change.ended) change.ended = today;
		if (change.status && change.status !== "done" && had.ended && !("ended" in change)) change.ended = "";
	}
	return changeFront(src, {
		...change,
		updated: today
	}, words);
}
/** An answer, a decision or an approval of the owner is worth something only when it says that it was the owner's. */
function byOwner(r, today, quote, where) {
	return {
		certainty: "confirmed",
		source: [...r ? Array.isArray(r.data.source) ? r.data.source : r.data.source ? [r.data.source] : [] : [], trim({
			who: "owner",
			quote,
			where,
			date: today
		})]
	};
}
/**
* What a word of the owner changes on a record: the site writes it when a button is pressed, the tool when it was said in a conversation.
* \`where\` tells the two apart, and \`words\` are quoted only when there were some.
*/
function ruled(r, status, today, words, where) {
	const final = [
		"approved",
		"current",
		"liked",
		"rejected"
	].includes(status);
	return {
		status,
		...final ? byOwner(r, today, words.trim() || void 0, where) : {},
		...r.type === "decision" && final ? { decided: today } : {},
		...r.type === "idea" && status === "rejected" && words ? { why_rejected: words } : {}
	};
}
/** \`text\` is what stands as the answer; it may hold more than the owner's words, when they took what was done meanwhile. */
var answered = (r, text, today, words, where) => ({
	status: "answered",
	answer: text,
	answered: today,
	...r.status === "done" ? {
		result: "",
		done_by: "",
		done_at: ""
	} : {},
	...byOwner(r, today, words.trim() || void 0, where)
});
/** What an assistant made of an answer. The answer itself stays as the owner gave it. */
var carried = (agent, result, today) => ({
	status: "done",
	result,
	done_by: agent,
	done_at: today
});
/** A yes or a no to work that may only begin once the owner agrees. */
var permitted = (r, yes, today, words, where) => ({
	ok: yes ? "given" : "refused",
	...byOwner(r, today, words.trim() || void 0, where)
});
var owned = (r) => r.source.some((s) => s.who === "owner");
// src/core/health.ts
var DAY = 864e5;
var ageOf = (d, today) => d ? Math.round((Date.parse(today) - Date.parse(d.slice(0, 10))) / DAY) : 0;
/** Things that look like keys. Only the kind is named, never the value. */
var SECRETS = [
	["مفتاح GitHub", /\\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})\\b/],
	["مفتاح خدمة", /\\b(?:sk-[A-Za-z0-9_-]{24,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}|xox[abprs]-[0-9A-Za-z-]{20,}|figd_[A-Za-z0-9_-]{30,})\\b/],
	["مفتاح خاص", /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/],
	["رمز دخول", /\\beyJ[A-Za-z0-9_-]{15,}\\.eyJ[A-Za-z0-9_-]{15,}\\.[A-Za-z0-9_-]{15,}\\b/]
];
function secretsIn(text) {
	const out = [];
	text.split("\\n").forEach((l, i) => {
		for (const [kind, re] of SECRETS) if (re.test(l)) out.push({
			kind,
			line: i + 1
		});
	});
	return out;
}
function notesOn(m, s) {
	const out = [], say = (what, need, recs, text) => out.push({
		what,
		need,
		ids: recs.map((r) => r.id),
		path: recs[0]?.path ?? "",
		text
	});
	for (const type of [
		"rule",
		"exception",
		"decision"
	]) for (const r of all(m, type)) if (r.status === "proposed") say("approve", "you", [r], r.title);
	for (const r of all(m, "question")) if (r.status === "open") say("answer", "you", [r], r.title);
	for (const r of all(m, "task")) {
		if (r.status === "review") say("review", "you", [r], r.title);
		if (r.data.sensitive === true && r.data.ok !== "given" && r.data.ok !== "refused" && ["open", "blocked"].includes(r.status)) say("allow", "you", [r], r.title);
	}
	for (const r of all(m, "inbox")) if (r.status !== "sorted") say("sort", "you", [r], r.title);
	for (const r of all(m, "decision")) if (r.status === "applied") say("applied", "look", [r], \`طُبّق قبل أن تعتمده: \${r.title}\`);
	for (const c of clashesOf(m, s.today)) say("clash", "you", [c.a, c.b], clashText(c));
	for (const t of twinsOf(m)) say("twin", "look", [t.a, t.b], twinText(t));
	for (const r of m.records.values()) {
		if (str(r.data.check_by) && str(r.data.check_by) < s.today && ![
			"archived",
			"old",
			"done"
		].includes(r.status)) say("old", "look", [r], \`مرّ موعد مراجعته: \${r.title}\`);
		if ((r.type === "rule" || r.type === "exception") && r.status === "approved" && isOver(r, s.today)) say("ended", "look", [r], \`انتهت مدته: \${r.title}\`);
		if (r.type === "question" && r.status === "open" && r.created && ageOf(dayOf(r), s.today) > s.staleDays) say("old", "look", [r], \`مفتوح منذ \${ageOf(r.created, s.today)} يومًا: \${r.title}\`);
	}
	for (const t of all(m, "task")) if (t.status === "claimed" && !holder(t, s.now)) say("stuck", "look", [t], \`انتهى حجزها ولم تُسلَّم: \${t.title}\`);
	for (const x of all(m, "session")) if (x.status === "open" && ageOf(str(x.data.started) || x.created, s.today) > 2) say("stuck", "look", [x], \`جلسة لم تُغلق: \${x.title}\`);
	for (const p of all(m, "project")) {
		if (p.status !== "active") continue;
		const last = [p, ...inProject(m, p.id)].map((r) => str(r.data.ended).slice(0, 10) || dayOf(r)).sort().at(-1) ?? "";
		if (last && ageOf(last, s.today) > s.staleDays) say("quiet", "look", [p], \`لم يُسجل فيه شيء منذ \${ageOf(last, s.today)} يومًا: \${p.title}\`);
	}
	for (const p of all(m, "project")) {
		const no = [
			!strings(p.data.goals).length && "الأهداف",
			p.status === "active" && !p.data.next && "الخطوة التالية",
			!p.data.stage && "المرحلة"
		].filter(Boolean);
		if (no.length) say("missing", "look", [p], \`\${p.title}: ينقصه \${no.join("، ")}\`);
	}
	for (const r of [
		...all(m, "rule"),
		...all(m, "exception"),
		...all(m, "decision")
	]) if (r.status === "approved" && !owned(r)) say("unproven", "you", [r], \`معتمد بلا كلام منك يثبته: \${r.title}\`);
	for (const r of m.records.values()) {
		const sch = schemaOf(m, r);
		if (!sch) continue;
		const main = bodyField(sch), bad = faultsOf(sch, main && r.body ? {
			...r.data,
			[main]: r.body
		} : r.data);
		if (bad.length) say("broken", "look", [r], \`\${r.title}: \${bad.map((f) => f.text).join("؛ ")}\`);
	}
	for (const t of m.troubles) out.push({
		what: "broken",
		need: "look",
		ids: [],
		path: t.path,
		text: \`\${t.path}: \${t.text}\`
	});
	for (const l of m.lost) {
		const r = m.records.get(l.from);
		say("broken", "look", [r], \`\${r.title}: يشير إلى \${l.to} وهو غير موجود\`);
	}
	for (const r of m.records.values()) for (const x of secretsIn(\`\${r.body}\\n\${JSON.stringify(r.data)}\`)) say("secret", "you", [r], \`فيه ما يشبه \${x.kind}. احذفه وألغِ المفتاح من مصدره\`);
	for (const d of m.docs) for (const x of secretsIn(d.text)) out.push({
		what: "secret",
		need: "you",
		ids: [],
		path: d.path,
		text: \`\${d.path}:\${x.line} فيه ما يشبه \${x.kind}\`
	});
	return out;
}
var clashText = (c) => c.how === "exception" ? \`«\${c.b.title}» تخالف قاعدة إلزامية أوسع منها: «\${c.a.title}». يُعمل بالأوسع حتى تعتمد استثناء\` : \`«\${c.a.title}» و«\${c.b.title}» تقولان شيئين مختلفين في الموضوع نفسه. يُعمل بالأحدث حتى تختار\`;
var twinText = (t) => \`«\${t.a.title}» و«\${t.b.title}» متشابهتان\`;
/** The share of rules, decisions and lessons that say where they come from. */
function sourced(m) {
	const x = [...m.records.values()].filter((r) => [
		"rule",
		"decision",
		"lesson",
		"identity",
		"showcase",
		"note",
		"pattern"
	].includes(r.type));
	return {
		with: x.filter((r) => r.source.length).length,
		of: x.length
	};
}
/** How many records stood at the end of each month, by the day they were made. What says no day is counted from the start. */
function growth(m, today) {
	const per = /* @__PURE__ */ new Map();
	let undated = 0;
	for (const r of m.records.values()) if (/^\\d{4}-\\d{2}/.test(r.created)) per.set(r.created.slice(0, 7), (per.get(r.created.slice(0, 7)) ?? 0) + 1);
	else undated++;
	const first = [...per.keys()].sort()[0];
	if (!first) return [];
	const out = [];
	let [y, mo] = first.split("-").map(Number), sum = undated;
	for (;;) {
		const k = \`\${y}-\${String(mo).padStart(2, "0")}\`;
		if (k > today.slice(0, 7)) break;
		sum += per.get(k) ?? 0;
		out.push({
			month: k,
			new: per.get(k) ?? 0,
			all: sum
		});
		if (++mo > 12) {
			mo = 1;
			y++;
		}
	}
	return out;
}
var inForce = (m, today) => all(m, "rule").filter((r) => awake(r, today));
// src/core/guard.ts
/** Files that say how the memory itself works, and who the owner is. */
var PROTECTED = [
	/^system\\//,
	/^\\.github\\//,
	/^(?:AGENTS|CLAUDE|START_HERE|README)\\.md$/,
	/^profile\\//
];
/** Ends that follow from the work itself and need nobody's yes. */
var FREE = /* @__PURE__ */ new Set([
	"done",
	"ended",
	"solved",
	"old"
]);
var says = (r) => (r?.source ?? []).filter((s) => s.who === "owner");
var inside = (path, folders) => folders.some((f) => path === f || path.startsWith(\`\${f.replace(/\\/+$/, "")}/\`));
function breaches(m, touches, who, message) {
	const out = [], say = (path, what, text) => out.push({
		path,
		what,
		text
	}), half = (path, text) => text === void 0 ? void 0 : readRecord({
		path,
		sha: "",
		text
	}, m.schemas);
	for (const t of touches) {
		if (t.after === void 0) continue;
		const old = new Set(secretsIn(t.before ?? "").map((x) => x.kind));
		for (const x of secretsIn(t.after)) if (!old.has(x.kind)) say(t.path, "secret", \`السطر \${x.line} فيه ما يشبه \${x.kind}\`);
		const h = /\\.md$/i.test(t.path) ? readFront(t.after) : void 0;
		if (h?.errors.length && /^(id|type):/m.test(t.after.slice(0, 600))) say(t.path, "head", \`بيانات الملف لا تُقرأ: \${h.errors[0]}\`);
		const a = half(t.from ?? t.path, t.before), b = half(t.path, t.after);
		if (a?.id && b && a.id !== b.id && !strings(b.data.aliases).includes(a.id)) say(t.path, "id", \`تغيّر المعرّف من \${a.id} إلى \${b.id || "لا شيء"}. المعرّفات ثابتة\`);
	}
	if (who === "owner") return out;
	const agent = m.records.get(who), ok = /^Owner-OK:[ \\t]*(\\S.*)$/im.test(message), joins = touches.some((t) => t.kind === "added" && /^agents\\/[^/]+\\/README\\.md$/.test(t.path) && half(t.path, t.after)?.type === "agent");
	if (!agent || agent.type !== "agent") {
		if (!joins) say("", "agent", "التعديل لا يحمل توقيع وكيل مسجل. أضف السطر Agent: agent-<name> إلى رسالة التعديل");
	} else {
		if (agent.status !== "registered") say("", "agent", \`\${agent.title} موقوف\`);
		const may = strings(agent.data.may);
		if (may.length && !may.includes("write") && touches.length) say("", "agent", \`\${agent.title} غير مسموح له بالكتابة\`);
	}
	const folders = strings(agent?.data.paths);
	for (const t of touches) {
		const a = half(t.from ?? t.path, t.before), b = half(t.path, t.after), paths = t.from ? [t.from, t.path] : [t.path];
		if (folders.length && !paths.every((p) => inside(p, folders))) say(t.path, "path", \`خارج المجلدات المسموحة له (\${folders.join("، ")})\`);
		if (!ok && paths.some((p) => PROTECTED.some((re) => re.test(p)))) say(t.path, "protected", "ملف محمي. يحتاج موافقة صاحب الذاكرة: Owner-OK: <كلامه> في رسالة التعديل");
		if (!ok && t.kind === "removed" && a?.id) say(t.path, "gone", \`حُذف السجل \${a.id}. السجلات تُؤرشف ولا تُحذف\`);
		if (!b?.id || !t.after) continue;
		const s = m.schemas.get(b.type), mine = s?.["x-owner"] ?? [], main = bodyField(s), value = (h, k) => k === main ? h?.body ?? "" : JSON.stringify(h?.data[k] ?? s?.properties?.[k]?.default ?? ""), fresh = !a?.id, started = (h) => !h || h.status === String(s?.properties?.status?.default ?? "");
		const moved = mine.filter((k) => {
			if (value(a, k) === value(b, k)) return false;
			if (k === "status" && FREE.has(b.status)) return false;
			if (k === "status" && b.status === "applied" && ["", "proposed"].includes(a?.status ?? "")) return false;
			if (b.type === "agent") return !fresh || k === "may" && strings(b.data.may).includes("close");
			return k === "status" || !started(a) || !started(b) || !s?.properties?.status;
		});
		const more = says(b).length > says(a).length;
		if (moved.length && !more && !ok) say(t.path, "owner", \`\${b.title || b.id}: \${moved.map((k) => s?.properties?.[k]?.title ?? k).join(" و")} لا يقررها إلا صاحب الذاكرة. اكتبه مقترحًا، أو أضف إلى source كلامه كما قاله\`);
		if (more && says(b).some((x) => !str(x.quote) && !str(x.where))) say(t.path, "quote", \`\${b.title || b.id}: منسوب إلى صاحب الذاكرة بلا نص كلامه (quote) ولا المكان المكتوب فيه (where)\`);
	}
	return out;
}
// src/core/story.ts
/** How many changes the code of a project had on each day, counted by the tool from the history of its repository. */
var ACTIVITY = "activity.json";
function readActivity(text) {
	try {
		const { repos } = JSON.parse(text ?? "");
		return Object.fromEntries(Object.entries(repos ?? {}).map(([k, days]) => [k, Object.fromEntries(Object.entries(days ?? {}).filter(([d, n]) => /^\\d{4}-\\d{2}-\\d{2}$/.test(d) && Number.isInteger(n) && n > 0))]));
	} catch {
		return {};
	}
}
/** A new count joins the old one. A copy may hold only the end of a history, so the larger number of a day stays. */
function writeActivity(had, repo, days) {
	const all = { ...had[repo] };
	for (const [d, n] of Object.entries(days)) all[d] = Math.max(all[d] ?? 0, n);
	const repos = Object.fromEntries(Object.entries({
		...had,
		[repo]: all
	}).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))]));
	return \`\${JSON.stringify({ repos }, null, 2)}\\n\`;
}
// tool/git.ts
/** The little of git that the tool needs. Nothing here rewrites history: a commit is built on top of the newest one, or not at all. */
var Refused = class extends Error {};
var READ = /\\.(md|markdown|json|ya?ml|csv|txt)$/i, MOST = 15e5;
/** What git says when somebody else was faster. */
var RACE = /fetch first|non-fast-forward|cannot lock ref|stale info|failed to update ref|incorrect old value/i, wait = (go) => void Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 150 + Math.random() * 400 * (go + 1));
var Repo = class {
	dir;
	constructor(from) {
		this.dir = this.at(from, ["rev-parse", "--show-toplevel"]).trim();
	}
	at(dir, args, more = {}) {
		return execFileSync("git", [
			"-c",
			"core.quotePath=false",
			...args
		], {
			cwd: dir,
			encoding: "utf8",
			maxBuffer: 1 << 30,
			stdio: [
				"pipe",
				"pipe",
				"pipe"
			],
			...more.input !== void 0 ? { input: more.input } : {},
			env: {
				...process.env,
				...more.env
			}
		});
	}
	git(args, more = {}) {
		return this.at(this.dir, args, more);
	}
	/** The answer, or nothing when git says no. */
	ask(args) {
		const r = spawnSync("git", [
			"-c",
			"core.quotePath=false",
			...args
		], {
			cwd: this.dir,
			encoding: "utf8",
			maxBuffer: 1 << 30
		});
		return r.status === 0 ? r.stdout.trim() : "";
	}
	get branch() {
		return this.ask([
			"symbolic-ref",
			"--short",
			"HEAD"
		]);
	}
	get shared() {
		return !!this.ask([
			"remote",
			"get-url",
			"origin"
		]);
	}
	config(name, value) {
		if (value === void 0) return this.ask([
			"config",
			"--get",
			name
		]);
		if (value) this.git([
			"config",
			"--local",
			name,
			value
		]);
		else this.ask([
			"config",
			"--local",
			"--unset",
			name
		]);
		return value;
	}
	sha(ref) {
		return this.ask([
			"rev-parse",
			"--verify",
			"--quiet",
			\`\${ref}^{commit}\`
		]);
	}
	/**
	* The branch everybody shares. It is the one in the settings, except while the memory has not reached that branch yet: then it is the
	* one this folder stands on. GitHub is asked before that is believed, because a fresh copy often holds a single branch.
	*/
	home(name, marker) {
		const held = (b) => ["refs/remotes/origin/", "refs/heads/"].some((at) => this.text(at + b, marker) !== void 0), here = this.branch;
		if (!here || here === name || held(name)) return name;
		if (this.shared) {
			if (spawnSync("git", [
				"fetch",
				"--quiet",
				"origin",
				\`+refs/heads/\${name}:refs/remotes/origin/\${name}\`
			], { cwd: this.dir }).status !== 0 || held(name)) return name;
		}
		return held(here) ? here : name;
	}
	/** The files of the folder as they are now, saved or not. */
	working() {
		const out = [];
		for (const path of this.git([
			"ls-files",
			"-z",
			"--cached",
			"--others",
			"--exclude-standard"
		]).split("\\0")) {
			if (!path || !READ.test(path)) continue;
			try {
				const full = join(this.dir, path);
				if (statSync(full).size <= MOST) out.push({
					path,
					sha: "",
					text: readFileSync(full, "utf8")
				});
			} catch {}
		}
		return out;
	}
	/** The names of all files, also of pictures and whatever else is not read. */
	names(ref) {
		const list = ref ? this.git([
			"ls-tree",
			"-r",
			"-z",
			"--name-only",
			ref
		]) : this.git([
			"ls-files",
			"-z",
			"--cached",
			"--others",
			"--exclude-standard"
		]);
		return new Set(list.split("\\0").filter(Boolean));
	}
	/** The files of one version. */
	files(ref) {
		const want = this.git([
			"ls-tree",
			"-r",
			"-z",
			"--long",
			ref
		]).split("\\0").map((l) => /^\\d+ blob ([0-9a-f]+) +(\\d+)\\t([\\s\\S]+)$/.exec(l)).filter((x) => !!x && READ.test(x[3]) && Number(x[2]) <= MOST);
		if (!want.length) return [];
		const all = execFileSync("git", ["cat-file", "--batch"], {
			cwd: this.dir,
			input: \`\${want.map((w) => w[1]).join("\\n")}\\n\`,
			maxBuffer: 1 << 30
		}), out = [];
		let at = 0;
		for (const w of want) {
			const end = all.indexOf(10, at), size = Number(all.toString("utf8", at, end).split(" ")[2]);
			out.push({
				path: w[3],
				sha: w[1],
				text: all.toString("utf8", end + 1, end + 1 + size)
			});
			at = end + 1 + size + 1;
		}
		return out;
	}
	text(ref, path) {
		const r = spawnSync("git", [
			"cat-file",
			"blob",
			\`\${ref}:\${path}\`
		], {
			cwd: this.dir,
			encoding: "utf8",
			maxBuffer: 1 << 30
		});
		return r.status === 0 ? r.stdout : void 0;
	}
	/** A commit with these changes on top of \`base\`, without touching the folder. */
	build(base, put, as) {
		const box = mkdtempSync(join(tmpdir(), "memory-")), env = {
			...as,
			GIT_INDEX_FILE: join(box, "index")
		};
		try {
			this.git(["read-tree", base], { env });
			const lines = Object.entries(put.files).map(([path, text]) => text === null ? \`0 \${"0".repeat(40)}\\t\${path}\` : \`100644 \${this.git([
				"hash-object",
				"-w",
				"--stdin"
			], { input: text }).trim()}\\t\${path}\`);
			this.git([
				"update-index",
				"-z",
				"--index-info"
			], {
				env,
				input: \`\${lines.join("\\0")}\\0\`
			});
			const tree = this.git(["write-tree"], { env }).trim();
			if (tree === this.ask(["rev-parse", \`\${base}^{tree}\`])) return base;
			return this.git([
				"commit-tree",
				tree,
				"-p",
				base,
				"-F",
				"-"
			], {
				env,
				input: put.message
			}).trim();
		} finally {
			rmSync(box, {
				recursive: true,
				force: true
			});
		}
	}
	/**
	* Writes on the branch everybody shares. \`make\` is given the newest files and says what to change; when somebody else was faster the
	* push is refused, and it is asked again with what they wrote. That is why two agents never hold the same task.
	*/
	publish(line, make, as) {
		const far = this.shared;
		for (let go = 0; go < 8; go++) {
			if (far) {
				const f = spawnSync("git", [
					"fetch",
					"--quiet",
					"origin",
					\`+refs/heads/\${line}:refs/remotes/origin/\${line}\`
				], {
					cwd: this.dir,
					encoding: "utf8"
				});
				if (f.status !== 0) throw new Refused(\`لم نصل إلى الفرع \${line} في GitHub: \${f.stderr.trim().split("\\n").at(-1)}\`);
			}
			const base = this.sha(far ? \`refs/remotes/origin/\${line}\` : \`refs/heads/\${line}\`);
			if (!base) throw new Refused(\`لا يوجد فرع اسمه \${line}\`);
			const put = make(this.files(base), base);
			if (!put) return {
				sha: base,
				pushed: far,
				note: ""
			};
			const made = this.build(base, put, as);
			if (made === base) return {
				sha: base,
				pushed: far,
				note: ""
			};
			if (far) {
				const p = spawnSync("git", [
					"push",
					"--quiet",
					"origin",
					\`\${made}:refs/heads/\${line}\`
				], {
					cwd: this.dir,
					encoding: "utf8"
				});
				if (p.status !== 0) {
					if (RACE.test(p.stderr)) {
						wait(go);
						continue;
					}
					throw new Refused(\`رفض GitHub الحفظ: \${p.stderr.trim().split("\\n").slice(-2).join(" ")}\`);
				}
				this.git([
					"update-ref",
					\`refs/remotes/origin/\${line}\`,
					made
				]);
			}
			return {
				sha: made,
				pushed: far,
				note: this.follow(line, made)
			};
		}
		throw new Refused("كتب غيرك في اللحظة نفسها مرات متتالية. أعد المحاولة");
	}
	/**
	* The next step of a branch that is only made from others, such as the lists: it holds these files and nothing else. It stands on the
	* step before it, so nobody has to force anything, and starts the branch when there is none. Gives back what git said when it refused.
	*/
	output(line, message, files, as) {
		const far = this.shared;
		for (let go = 0; go < 5; go++) {
			if (far) spawnSync("git", [
				"fetch",
				"--quiet",
				"origin",
				\`+refs/heads/\${line}:refs/remotes/origin/\${line}\`
			], { cwd: this.dir });
			const base = this.sha(far ? \`refs/remotes/origin/\${line}\` : \`refs/heads/\${line}\`), box = mkdtempSync(join(tmpdir(), "memory-")), env = {
				...as,
				GIT_INDEX_FILE: join(box, "index")
			};
			let made;
			try {
				const rows = Object.entries(files).map(([path, text]) => \`100644 \${this.git([
					"hash-object",
					"-w",
					"--stdin"
				], { input: text }).trim()}\\t\${path}\`);
				this.git([
					"update-index",
					"--add",
					"-z",
					"--index-info"
				], {
					env,
					input: \`\${rows.join("\\0")}\\0\`
				});
				const tree = this.git(["write-tree"], { env }).trim();
				if (base && tree === this.ask(["rev-parse", \`\${base}^{tree}\`])) return "";
				made = this.git([
					"commit-tree",
					tree,
					...base ? ["-p", base] : [],
					"-F",
					"-"
				], {
					env,
					input: message
				}).trim();
			} finally {
				rmSync(box, {
					recursive: true,
					force: true
				});
			}
			if (!far) return this.git([
				"update-ref",
				\`refs/heads/\${line}\`,
				made
			]), "";
			const p = spawnSync("git", [
				"push",
				"--quiet",
				"origin",
				\`\${made}:refs/heads/\${line}\`
			], {
				cwd: this.dir,
				encoding: "utf8"
			});
			if (p.status === 0) return this.git([
				"update-ref",
				\`refs/remotes/origin/\${line}\`,
				made
			]), "";
			if (!RACE.test(p.stderr)) return p.stderr.trim().split("\\n").slice(-2).join(" ");
			wait(go);
		}
		return "كتب غيرك في اللحظة نفسها";
	}
	/** The newest version on the shared branch. The folder is brought along when it stands there and nothing of its own is in the way. */
	newest(line) {
		const far = this.shared;
		if (far) {
			const f = spawnSync("git", [
				"fetch",
				"--quiet",
				"origin",
				\`+refs/heads/\${line}:refs/remotes/origin/\${line}\`
			], {
				cwd: this.dir,
				encoding: "utf8"
			});
			if (f.status !== 0) throw new Refused(\`لم نصل إلى الفرع \${line} في GitHub: \${f.stderr.trim().split("\\n").at(-1)}\`);
		}
		const sha = this.sha(far ? \`refs/remotes/origin/\${line}\` : \`refs/heads/\${line}\`);
		return sha && far ? {
			sha,
			note: this.follow(line, sha)
		} : void 0;
	}
	/** Brings the folder along when it stands on the same branch. */
	follow(line, made) {
		if (this.branch !== line) return this.shared ? "" : (this.git([
			"update-ref",
			\`refs/heads/\${line}\`,
			made
		]), "");
		if (spawnSync("git", [
			"merge",
			"--ff-only",
			"--quiet",
			made
		], { cwd: this.dir }).status === 0) return "";
		return \`مجلدك لم يتحدّث لأن فيه تعديلات غير محفوظة أو لم تُرسل. شغّل: git pull --rebase --autostash origin \${line}\`;
	}
	/** The commits from one version to another, oldest first, each with what it changed. */
	steps(base, head) {
		const range = base ? \`\${base}..\${head}\` : head;
		return this.git([
			"log",
			"--no-merges",
			"--reverse",
			"-z",
			"--format=%H%x1f%aI%x1f%an%x1f%s%x1f%b",
			range
		]).split("\\0").filter((l) => l.trim()).map((l) => {
			const [sha, date, author, title, body] = l.replace(/^\\n/, "").split("");
			return {
				sha,
				date,
				author,
				title,
				body: body.trim()
			};
		});
	}
	touched(sha) {
		const p = this.git([
			"diff-tree",
			"--root",
			"--no-commit-id",
			"-r",
			"-z",
			"-M",
			"--name-status",
			sha
		]).split("\\0"), out = [];
		for (let i = 0; i < p.length - 1;) {
			const k = p[i++];
			if (k.startsWith("R") || k.startsWith("C")) out.push({
				from: p[i++],
				path: p[i++],
				kind: k.startsWith("R") ? "renamed" : "added"
			});
			else out.push({
				path: p[i++],
				kind: k === "A" ? "added" : k === "D" ? "removed" : "changed"
			});
		}
		return out;
	}
};
// tool/cli.ts
/** The command line of the memory, for assistants and for people. One file, no installation: node system/tools/memory.mjs */
var HELP = \`ذاكرة مشتركة: أداة واحدة للقراءة والكتابة، بلا تثبيت ولا خدمات مدفوعة.

  node system/tools/memory.mjs <أمر>

ابدأ وانتهِ
  start    --agent <وكيل> --project <مشروع> [--domain design] [--output app] ["المهمة بكلمات"]
           يفتح جلسة، ويعطيك السياق المناسب، وما ينتظرك من أجوبة وتسليمات ومهام
  end      --did "..." [--left "..."] [--next "..."] [--applied rule-x]     يغلق الجلسة ويسجل ما حدث

اقرأ
  context  --project <مشروع> [--domain ..] [--output ..] [--task ..] [--section ..] [--budget 6000] ["كلمات"]
  rules    --project <مشروع> [--domain ..] [--output ..]    التعليمات السارية، وما تغلّب على ماذا ولماذا
  find     "كلمات" [--type rule] [--project ..] [--domain ..] [--status ..] [--who owner]
  show     <معرّف>            السجل وما يشير إليه وما يرتبط به
  list     <نوع> [--project ..] [--status ..]
  kinds    [نوع]              الأنواع، أو حقول نوع واحد
  queue    [--project ..]      ما ينتظر التنفيذ: أجوبة صاحب الذاكرة، ثم المهام المتاحة بالترتيب

اكتب
  new      <نوع> --title "..." [--project ..|--domain ..] [--body "..."] [--set field=value ...] [--slug english-name]
  set      <معرّف> field=value ... [--body "..."]
  claim    <مهمة>              تحجزها لك، ولا يستطيع غيرك حجزها حتى تنتهي المدة
  release  <مهمة>              تعيدها إلى الانتظار
  block    <مهمة> --why "..."
  done     <مهمة> --result "..."      تنتقل إلى مراجعة صاحب الذاكرة
  done     <سؤال|ملاحظة|فكرة> --result "..."   نفّذت ما قاله، وهذا ما فعلته
  handoff  --task <مهمة> [--to <وكيل>] --did "..." --left "..." [--beware "..."]
  accept   <تسليم>

ما قاله صاحب الذاكرة في المحادثة، بكلامه، فلا ينتظره في الموقع
  answer   <سؤال> "..."        جوابه عن سؤال مسجل
  approve  <سجل> "..."         موافقته على مقترح، أو على مهمة حساسة
  reject   <سجل> "..."

افحص
  check                       سلامة البيانات والروابط والقواعد
  guard    [--base ..] [--head ..]   هل بقي كل وكيل داخل صلاحياته
  stats                       أعداد من السجلات والتعديلات الفعلية
  index    [--out <مجلد>]      فهارس مولّدة لمن لا يستطيع تشغيل الأداة، على الفرع index أو في مجلد
  work     --project <مشروع> --code <مجلد>   عدّ أيام العمل على كود المشروع، لخطه الزمني
  export   --out <ملف.json>    الذاكرة كاملة في ملف واحد
  hook                        يفحص تعديلاتك قبل كل push
  migrate                     ينقل ذاكرة قديمة إلى الصيغة الحالية

كل أمر يكتب يحفظ في GitHub على الفرع المشترك مباشرة. أضف --local ليكتب في مجلدك فقط.
--agent و--session يُحفظان بعد start، فلا تكررهما.\`;
function parseArgs(argv) {
	const out = { _: [] }, flags = /* @__PURE__ */ new Set([
		"local",
		"json",
		"help",
		"all",
		"quiet",
		"sure"
	]);
	for (let i = 0; i < argv.length; i++) {
		const a = argv[i];
		if (!a.startsWith("--")) {
			out._.push(a);
			continue;
		}
		const eq = a.indexOf("="), k = a.slice(2, eq > 0 ? eq : void 0), v = eq > 0 ? a.slice(eq + 1) : flags.has(k) ? true : argv[++i];
		if (v === void 0) throw new Refused(\`الخيار --\${k} يحتاج قيمة\`);
		const had = out[k];
		out[k] = had === void 0 || typeof had === "boolean" ? v : [...Array.isArray(had) ? had : [had], String(v)];
	}
	return out;
}
var one = (a, k) => Array.isArray(a[k]) ? String(a[k].at(-1)) : typeof a[k] === "string" ? a[k] : "";
var many = (a, k) => Array.isArray(a[k]) ? a[k] : typeof a[k] === "string" ? [a[k]] : [];
var memoryOf = (files) => {
	const s = readSchemas(files.filter((f) => f.path.startsWith(SCHEMAS)));
	return buildMemory(files.filter((f) => !f.path.startsWith("system/tools/")), s);
};
var configOf = (files) => readConfig(files.find((f) => f.path === MARKER)?.text);
var localDay = (d) => \`\${d.getFullYear()}-\${String(d.getMonth() + 1).padStart(2, "0")}-\${String(d.getDate()).padStart(2, "0")}\`;
function agentId(d, m, must = true) {
	const w = one(d.a, "agent") || d.env.MEMORY_AGENT || d.repo.config("memory.agent");
	if (!w && !must) return "";
	if (!w) throw new Refused("من أنت؟ أضف --agent <اسم الوكيل>. الوكلاء المسجلون: " + all(m, "agent").map((x) => folderOf(x.path).split("/").at(-1)).join("، "));
	const r = lookup(m, w, "agent");
	if (!r) throw new Refused(\`لا يوجد وكيل مسجل باسم \${w}. سجّل نفسك أولًا:\\n  node system/tools/memory.mjs new agent --slug \${slugOf(w) || "my-agent"} --title "\${w}" --set tool="..." --set connects=git --agent \${slugOf(w) || "my-agent"}\`);
	return r.id;
}
/** With two accounts of one tool nobody can tell from outside which one is speaking. It is asked once, and never guessed. */
function surely(d, m, id) {
	const mine = twinsOf$1(m, id).filter((r) => r.status === "registered").sort((a, b) => str(a.data.twin).localeCompare(str(b.data.twin)));
	if (mine.length < 2 || d.a.sure === true) return id;
	const env = d.env.MEMORY_AGENT && lookup(m, d.env.MEMORY_AGENT, "agent");
	if (env && mine.some((r) => r.id === env.id)) return env.id;
	if (d.repo.config("memory.account") === id) return id;
	const slug = (r) => folderOf(r.path).split("/").at(-1);
	throw new Refused([
		\`لصاحب الذاكرة \${mine.length} من الحسابات في هذه الأداة، ولكل حساب سجل:\`,
		...mine.map((r) => \`- \${r.title}: --agent \${slug(r)}\`),
		"إذا كانت تعليمات حسابك أو رسالته تقول أيها أنت، فأعد الأمر بالاسم الصحيح ومعه --sure.",
		"إذا لم تعرف فاسأله: «من أي حساب أعمل الآن؟». لا تخمّن."
	].join("\\n"));
}
var sessionId = (d) => one(d.a, "session") || d.env.MEMORY_SESSION || d.repo.config("memory.session");
/** The names a change is signed with, when the machine has none of its own. */
function author(d, m, agent) {
	if (d.repo.config("user.email") && d.repo.config("user.name")) return {};
	const name = m.records.get(agent)?.title ?? "Agent", mail = \`\${agent || "agent"}@agents.invalid\`;
	return {
		GIT_AUTHOR_NAME: name,
		GIT_AUTHOR_EMAIL: mail,
		GIT_COMMITTER_NAME: name,
		GIT_COMMITTER_EMAIL: mail
	};
}
var signed = (title, agent, session, more = "") => \`\${title}\\n\${more ? \`\\n\${more}\\n\` : ""}\\n\${agent ? \`Agent: \${agent}\\n\` : ""}\${session ? \`Session: \${session}\\n\` : ""}\`;
/** Everything that writes goes through here: on the shared branch, or with --local into the folder. */
function write(d, make) {
	const to = line(d);
	if (d.a.local === true || !d.repo.shared && !d.repo.sha(\`refs/heads/\${to}\`)) {
		const files = d.repo.working(), put = make(memoryOf(files), files);
		if (!put) return "";
		for (const [path, text] of Object.entries(put.files)) {
			if (text === null) throw new Refused("لا يحذف --local الملفات");
			mkdirSync(dirname(join(d.repo.dir, path)), { recursive: true });
			writeFileSync(join(d.repo.dir, path), text);
		}
		return "كُتب في مجلدك فقط. لا يراه أحد حتى تحفظه في GitHub (git add ثم commit ثم push).";
	}
	let who = "";
	const res = d.repo.publish(to, (files) => {
		const m = memoryOf(files), put = make(m, files);
		who = put?.agent ?? agentId(d, m, false);
		if (put) {
			for (const [p, t] of Object.entries(put.files)) if (t) for (const x of secretsIn(t)) throw new Refused(\`لم يُحفظ: \${p} السطر \${x.line} فيه ما يشبه \${x.kind}\`);
		}
		return put;
	}, author(d, memoryOf(d.repo.working()), who));
	return [res.pushed ? \`حُفظ في GitHub على الفرع \${to} (\${res.sha.slice(0, 7)}).\` : \`حُفظ في الفرع \${to} على هذا الجهاز (\${res.sha.slice(0, 7)}). لا يوجد مستودع بعيد.\`, res.note].filter(Boolean).join("\\n");
}
var line = (d) => one(d.a, "branch") || d.env.MEMORY_BRANCH || d.repo.home(d.config.branch, "system/memory.json");
var label = (m, r) => {
	const s = m.schemas.get(r.type), status = r.status ? nameOf(s, "status", r.status) : "", kind = r.type === "rule" ? nameOf(s, "kind", r.data.kind) : "";
	return \`\${r.title}  [\${[
		titleOf(s, r.type),
		kind,
		status
	].filter(Boolean).join("، ")}]  \${r.id}\`;
};
var say = (x) => x.no === "taken" ? \`محجوزة. يعمل عليها \${x.by} حتى \${x.until}\` : x.no === "approval" ? "تحتاج موافقة صاحب الذاكرة قبل أن يبدأ بها أحد (sensitive). اطلبها في الجلسة، أو انتظر حتى يوافق من الموقع" : x.no === "reserved" ? \`مخصصة لـ \${x.for}\` : x.no === "closed" ? \`لم تعد متاحة، حالتها \${x.status}\` : x.no === "holder" ? \`يحجزها \${x.by}\` : x.why === "paused" ? "هذا الوكيل موقوف" : x.why === "may" ? "صلاحيات هذا الوكيل لا تسمح بذلك" : "هذا الوكيل غير مسجل";
var TOOL = "node system/tools/memory.mjs";
/** Where the owner's words were said, as it is written beside them. */
var THERE = "المحادثة";
/** A yes or a no of the owner, given in the conversation. Without his words nothing is decided in his name. */
function decided(d, yes) {
	const text = d.a._.slice(2).join(" ").trim();
	if (!text) throw new Refused(\`اكتب كلامه كما قاله: \${yes ? "approve" : "reject"} <سجل> "..."\`);
	const saved = write(d, (m, files) => {
		const agent = agentId(d, m), r = lookup(m, d.a._[1] ?? "");
		if (!r) throw new Refused(\`لا يوجد سجل باسم \${d.a._[1] ?? ""}\`);
		const s = m.schemas.get(r.type), to = (yes ? ["approved", "current"] : ["rejected"]).find((x) => s["x-owner"]?.includes("status") && s.properties?.status?.enum?.includes(x)), set = r.type === "task" ? permitted(r, yes, d.today, text, THERE) : to ? ruled(r, to, d.today, text, THERE) : void 0;
		if (!set) throw new Refused(\`\${titleOf(s, r.type)}: هذا النوع لا يُعتمد ولا يُرفض. عدّل حقوله بالأمر set\`);
		return {
			message: signed(\`\${yes ? "موافقة" : "رفض"}: \${r.title.slice(0, 70)}\`, agent, sessionId(d)),
			files: { [r.path]: edited(s, files.find((f) => f.path === r.path).text, set, d.today) },
			agent
		};
	});
	d.out(saved);
	return 0;
}
/** One question in the words the assistant can ask it with, and how the answer is written down. */
var asking = (q) => [
	\`- \${q.title}  \${q.id}\`,
	str(q.data.interim) ? \`  يُعمل الآن بهذا: \${str(q.data.interim).replace(/\\s+/g, " ")}\` : "",
	strings(q.data.options).length ? \`  الخيارات: \${strings(q.data.options).join("، ")}\` : ""
].filter(Boolean).join("\\n");
/** What the owner said and nobody has acted on: answers in records, and the older notes with answers to the lines of tables. */
/** Counts the changes to the code of a project by day, for its timeline. Only numbers reach the memory, and no word of the code. */
function counted(d) {
	const at = resolve(d.cwd, one(d.a, "code")), git = (...a) => {
		const r = spawnSync("git", [
			"-C",
			at,
			...a
		], {
			encoding: "utf8",
			maxBuffer: 1 << 28
		});
		return r.status === 0 ? r.stdout.trim() : "";
	}, top = git("rev-parse", "--show-toplevel");
	if (!top) throw new Refused(\`لا يوجد مستودع Git في \${at}\`);
	const days = {};
	for (const x of git("log", "--no-merges", "--format=%ad", "--date=short").split("\\n")) if (x) days[x] = (days[x] ?? 0) + 1;
	const name = (git("remote", "get-url", "origin") || top).replace(/\\.git$/, "").split(/[/:]/).at(-1);
	let same = false;
	const saved = write(d, (m, files) => {
		const session = sessionId(d) ? lookup(m, sessionId(d), "session") : void 0, project = target(d, m).project ?? m.records.get(session?.project ?? "");
		if (!project) throw new Refused("لأي مشروع هذا الكود؟ --project <المشروع>");
		const path = \`\${folderOf(project.path)}/\${ACTIVITY}\`, src = files.find((f) => f.path === path)?.text, text = writeActivity(readActivity(src), name, days);
		same = text === src;
		if (same) return void 0;
		const agent = agentId(d, m);
		return {
			message: signed(\`أيام العمل على \${name}\`, agent, sessionId(d)),
			files: { [path]: text },
			agent
		};
	});
	return \`أيام العمل المعدودة في \${name}: \${Object.keys(days).length}\\n\${same ? "لا جديد فيها." : saved}\`;
}
function said(m, project = "", most = 20) {
	const list = answersLeft(m, project), notes = notesLeft(m, project), n = list.length + notes.length, flat = (s, k) => s.replace(/\\s+/g, " ").length > k ? \`\${s.replace(/\\s+/g, " ").slice(0, k)}…\` : s.replace(/\\s+/g, " "), home = (r) => !project && r.project ? \` (\${m.records.get(r.project)?.title ?? r.project})\` : "";
	if (!n) return "";
	return [
		\`قاله صاحب الذاكرة ولم يُنفّذ بعد، \${n}. ابدأ به قبل أي مهمة:\`,
		...list.slice(0, most).map((q) => \`- \${q.title}\${home(q)}\\n  جوابه: «\${flat(str(q.data.answer), 300)}»  \${q.id}\`),
		...list.length > most ? [\`- و\${list.length - most} غيرها: \${TOOL} list question --status answered\`] : [],
		...notes.slice(0, most).map((f) => \`- كلامه في \${f.path}\`),
		\`بعد كل واحد: \${TOOL} done <المعرّف> --result "ما فعلته وأين"\`
	].join("\\n");
}
/** field=value; a list is written with | between its parts, a group as JSON. */
function values(m, type, pairs) {
	const s = m.schemas.get(type), out = {};
	for (const p of pairs) {
		const i = p.indexOf("=");
		if (i < 1) throw new Refused(\`اكتب الحقل هكذا: field=value، لا «\${p}»\`);
		const k = p.slice(0, i).trim(), raw = p.slice(i + 1), f = s?.properties?.[k];
		if (/^\\s*[[{]/.test(raw)) try {
			out[k] = JSON.parse(raw);
			continue;
		} catch {}
		const v = f?.type === "array" ? raw.split("|").map((x) => x.trim()) : f?.type === "integer" || f?.type === "number" ? Number(raw) : f?.type === "boolean" ? raw === "true" : raw;
		out[k] = k in out && Array.isArray(out[k]) && Array.isArray(v) ? [...out[k], ...v] : v;
	}
	return out;
}
/** Words given with --body; a single - reads them from what is piped in. */
var words = (a) => (one(a, "body") === "-" ? readFileSync(0, "utf8") : one(a, "body")).replace(/\\\\n/g, "\\n");
var target = (d, m) => {
	const p = one(d.a, "project"), project = p ? lookup(m, p, "project") : void 0;
	if (p && !project) throw new Refused(\`لا يوجد مشروع باسم \${p}. المشاريع: \${all(m, "project").map((x) => folderOf(x.path).split("/").at(-1)).join("، ")}\`);
	return {
		project,
		domains: many(d.a, "domain").map((x) => {
			const r = lookup(m, x, "domain");
			if (!r) throw new Refused(\`لا يوجد مجال باسم \${x}. المجالات: \${all(m, "domain").map((y) => folderOf(y.path).split("/").at(-1)).join("، ")}\`);
			return r.id;
		})
	};
};
function context(d, m, files, at = d.repo.sha("HEAD")) {
	const { project, domains } = target(d, m), by = new Map(files.map((f) => [f.path, f.text]));
	return contextFor(m, {
		today: d.today,
		at,
		...project ? { project: project.id } : {},
		domains,
		...one(d.a, "task") ? { task: one(d.a, "task") } : {},
		...one(d.a, "section") ? { section: one(d.a, "section") } : {},
		outputs: many(d.a, "output"),
		words: d.a._.slice(1).join(" "),
		budget: Number(one(d.a, "budget")) || 6e3,
		read: (p) => by.get(p)
	});
}
/** What stands wrong in the files, as lines; the first part must be mended, the second is worth knowing. */
/** A place inside this memory, and not on the web or in another repository. */
var inHere = (s) => !!s && !/^[a-z][a-z+.-]*:|^\\/\\/|@[^/\\s]+:/i.test(s);
function problems(files, names) {
	const m = memoryOf(files), bad = [], know = [];
	const marker = files.find((f) => f.path === MARKER);
	if (!marker) bad.push(\`\${MARKER}: غير موجود، ومن دونه لا يعرف الموقع أن هذا المستودع ذاكرة\`);
	else try {
		JSON.parse(marker.text);
	} catch {
		bad.push(\`\${MARKER}: ليس JSON صالحًا\`);
	}
	if (configOf(files).format > 1) bad.push(\`\${MARKER}: الصيغة \${configOf(files).format} أحدث من هذه الأداة (1). حدّث system/tools\`);
	for (const f of files) if (f.path.endsWith(".json") && (f.path.startsWith("system/") || /(?:tokens|activity)\\.json$/.test(f.path))) try {
		JSON.parse(f.text);
	} catch (e) {
		bad.push(\`\${f.path}: ليس JSON صالحًا (\${e instanceof Error ? e.message.split("\\n")[0] : ""})\`);
	}
	for (const t of m.troubles) (t.what === "quotes" ? know : bad).push(\`\${t.path}: \${t.text}\`);
	for (const r of m.records.values()) {
		const s = m.schemas.get(r.type);
		if (!s) continue;
		const main = bodyField(s);
		for (const f of faultsOf(s, main && r.body ? {
			...r.data,
			[main]: r.body
		} : r.data)) (f.what === "unknown" ? know : bad).push(\`\${r.path}: \${f.text}\`);
	}
	if (names) {
		const folders = /* @__PURE__ */ new Set();
		for (const n of names) for (let i = n.indexOf("/"); i > 0; i = n.indexOf("/", i + 1)) folders.add(n.slice(0, i));
		const stands = (p) => names.has(p) || folders.has(p.replace(/\\/$/, ""));
		for (const r of m.records.values()) {
			const beside = [
				...strings(r.data.pictures),
				...strings(r.data.assets),
				...r.type === "identity" ? strings(r.data.tokens) : []
			];
			for (const p of beside) if (inHere(p) && !stands(reach(r.path, p))) bad.push(\`\${r.path}: الملف \${p} غير موجود\`);
			for (const o of r.source) if (o.where && inHere(o.where) && /^[^\\s]+\\/[^\\s]+\\.[a-z0-9]+(#\\S*)?$/i.test(o.where) && !names.has(o.where.split("#")[0])) bad.push(\`\${r.path}: المصدر \${o.where} غير موجود\`);
		}
	}
	for (const l of m.lost) bad.push(\`\${m.records.get(l.from).path}: يشير إلى \${l.to} (\${l.as}) وهو غير موجود\`);
	for (const f of files) for (const x of secretsIn(f.text)) bad.push(\`\${f.path}:\${x.line}: فيه ما يشبه \${x.kind}\`);
	for (const c of clashesOf(m, (/* @__PURE__ */ new Date()).toISOString().slice(0, 10))) know.push(\`قاعدتان متعارضتان في «\${c.topic}»: \${c.a.id} و\${c.b.id}\`);
	return {
		bad,
		know
	};
}
function guard(d, base, head) {
	const out = [];
	for (const s of d.repo.steps(base, head)) {
		const before = d.repo.sha(\`\${s.sha}~1\`) ? memoryOf(d.repo.files(\`\${s.sha}~1\`)) : memoryOf(d.repo.files(s.sha)), after = before.schemas.size ? before : memoryOf(d.repo.files(s.sha)), touches = d.repo.touched(s.sha).map((t) => ({
			...t,
			before: t.kind === "added" ? void 0 : d.repo.text(\`\${s.sha}~1\`, t.from ?? t.path),
			after: t.kind === "removed" ? void 0 : d.repo.text(s.sha, t.path)
		})), who = whoDid(after, s, d.config.owners), found = breaches(after, touches, who, \`\${s.title}\\n\\n\${s.body}\`);
		if (found.length) out.push({
			sha: s.sha,
			date: s.date,
			title: s.title,
			who,
			found
		});
	}
	return out;
}
var breachText = (found) => found.map((f) => [\`\${f.sha.slice(0, 7)} \${f.title}\${f.who ? \`  (\${f.who})\` : ""}\`, ...f.found.map((b) => \`  - \${b.path ? \`\${b.path}: \` : ""}\${b.text}\`)].join("\\n")).join("\\n");
/** Lists that a program or a person can read without running anything. They say from which version they were made. */
function indexes(m, at, today, more = {}) {
	const note = \`> ملف مولّد آليًا من الإصدار \${at.slice(0, 7)} في \${today}. لا تعدّله: عدّل السجل نفسه.\\n\`, cell = (s) => s.replace(/\\s+/g, " ").replace(/\\|/g, "\\\\|").trim(), out = {};
	const projects = all(m, "project");
	out["INDEX.md"] = [
		"# فهرس الذاكرة\\n",
		note,
		\`\${projects.length} مشاريع، \${all(m, "domain").length} مجالات، \${m.records.size} سجلًا. القواعد السارية في [RULES.md](RULES.md).\\n\`,
		"## المشاريع\\n",
		"| المشروع | الحالة | أين وصل | المجلد |\\n|---|---|---|---|",
		...projects.map((p) => \`| \${cell(p.title)} | \${nameOf(m.schemas.get("project"), "status", p.status)} | \${cell(str(p.data.stage))} | \\\`\${folderOf(p.path)}\\\` |\`),
		...[...m.byType].filter(([t]) => !["project", "rule"].includes(t)).sort(([a], [b]) => a.localeCompare(b)).flatMap(([t, list]) => [
			\`\\n## \${pluralOf(m.schemas.get(t), t)}\\n\`,
			"| العنوان | الحالة | المعرّف | الملف |\\n|---|---|---|---|",
			...[...list].sort((a, b) => a.path.localeCompare(b.path)).map((r) => \`| \${cell(r.title)} | \${r.status ? nameOf(m.schemas.get(t), "status", r.status) : ""} | \\\`\${r.id}\\\` | \\\`\${r.path}\\\` |\`)
		]),
		""
	].join("\\n");
	const rules = inForce(m, today);
	out["RULES.md"] = [
		"# القواعد السارية\\n",
		note,
		"الإلزامي لا يُتجاوز إلا باستثناء معتمد. الافتراضي يُعمل به ما لم توجد تعليمة أخص. التفضيل يُراعى عند الإمكان. ما لم يُعتمد بعد ليس هنا.\\n",
		...[
			"general",
			"domain",
			"project",
			"section",
			"task"
		].flatMap((level) => {
			const here = rules.filter((r) => levelOf(r) === level);
			if (!here.length) return [];
			const groups = /* @__PURE__ */ new Map();
			for (const r of here) {
				const g = r.project ? m.records.get(r.project)?.title ?? r.project : r.domains.map((x) => m.records.get(x)?.title ?? x).join("، ") || "لكل عمل";
				groups.set(g, [...groups.get(g) ?? [], r]);
			}
			return [...groups].flatMap(([g, list]) => [
				\`## \${g}\\n\`,
				...list.map((r) => \`- **\${nameOf(m.schemas.get("rule"), "kind", kindOf(r))}:** \${cell(r.text)} \\\`\${r.id}\\\`\`),
				""
			]);
		})
	].join("\\n");
	out["index.json"] = \`\${JSON.stringify({
		made_from: at,
		made_on: today,
		...more,
		records: [...m.records.values()].map((r) => ({
			id: r.id,
			type: r.type,
			title: r.title,
			status: r.status,
			path: r.path,
			project: r.project,
			domains: r.domains,
			links: (m.out.get(r.id) ?? []).map((t) => t.to)
		}))
	}, null, 1)}\\n\`;
	return out;
}
var LISTS = "index";
/**
* Puts the lists on their own branch, for whoever reads the memory without running anything, and looks at every change since the last
* time. GitHub does it after each push when its machines may run; the tool does it at the end of a session, so that nothing waits for them.
*/
function publishLists(d, head) {
	if (d.repo.shared) d.repo.ask([
		"fetch",
		"--quiet",
		"origin",
		\`+refs/heads/\${LISTS}:refs/remotes/origin/\${LISTS}\`
	]);
	let last = {};
	try {
		last = JSON.parse(d.repo.text(d.repo.shared ? \`refs/remotes/origin/\${LISTS}\` : \`refs/heads/\${LISTS}\`, "index.json") ?? "{}");
	} catch {}
	const base = (last.guarded && d.repo.ask([
		"merge-base",
		last.guarded,
		head
	]) === last.guarded ? last.guarded : "") || d.repo.ask([
		"log",
		"--diff-filter=A",
		"--format=%H",
		head,
		"--",
		"system/memory.json"
	]).split("\\n").at(-1) || head, found = base === head ? [] : guard(d, base, head), m = memoryOf(d.repo.files(head)), files = indexes(m, head, d.today, {
		guarded: head,
		breaches: [...last.breaches ?? [], ...found.map((f) => ({
			sha: f.sha,
			date: f.date,
			title: f.title,
			who: f.who,
			found: f.found.map((b) => b.text)
		}))].slice(-50)
	}), no = d.repo.output(LISTS, \`فهارس الإصدار \${head.slice(0, 7)}\`, files, author(d, m, ""));
	return {
		note: no ? \`لم تُحدّث الفهارس: \${no}\` : "",
		found
	};
}
var COMMANDS = {
	start(d) {
		const now = d.a.local === true ? void 0 : d.repo.newest(line(d)), files = now ? d.repo.files(now.sha) : d.repo.working(), m = memoryOf(files), agent = surely(d, m, agentId(d, m)), c = context(d, m, files, now?.sha), { project } = target(d, m), about = d.a._.slice(1).join(" ") || (one(d.a, "task") ? lookup(m, one(d.a, "task"), "task")?.title ?? "" : "") || "جلسة عمل";
		const slug = \`\${agent.replace(/^agent-/, "")}-\${d.moment.slice(11, 16).replace(":", "")}-\${Math.random().toString(36).slice(2, 5)}\`, made = draft(m, "session", {
			title: about.slice(0, 90),
			agent,
			started: d.moment,
			status: "open",
			about,
			read: c.given,
			tasks: one(d.a, "task") ? [lookup(m, one(d.a, "task"), "task")?.id ?? ""] : [],
			by: agent
		}, {
			today: d.today,
			by: agent,
			id: \`session-\${d.today.replace(/-/g, "").slice(2)}-\${slug}\`,
			spot: project ? { project: project.id } : { agent }
		});
		const saved = write(d, () => ({
			message: signed(\`جلسة: \${about.slice(0, 60)}\`, agent, made.id),
			files: { [made.path]: made.text },
			agent
		}));
		d.repo.config("memory.agent", agent);
		if (twinsOf$1(m, agent).length > 1) d.repo.config("memory.account", agent);
		d.repo.config("memory.session", made.id);
		const wait = waitingHandoffs(m, agent).filter((h) => !project || h.project === project.id), next = queue(m, d.moment, agent, project?.id).slice(0, 8);
		d.out(c.text);
		d.out(\`\\n---\\n\\nالجلسة: \${made.id}\\n\${saved}\`);
		if (now?.note && !saved.includes(now.note)) d.out(now.note);
		const words = said(m, project?.id);
		if (words) d.out(\`\\n\${words}\`);
		if (wait.length) d.out(\`\\nتسليمات تنتظرك:\\n\${wait.map((h) => \`- \${h.title}  \${h.id}\`).join("\\n")}\\nاستلمها: node system/tools/memory.mjs accept <المعرّف>\`);
		if (next.length) d.out(\`\\nمهام متاحة:\\n\${next.map((t) => \`- \${t.title}  \${t.id}\`).join("\\n")}\\nاحجزها قبل أن تبدأ: node system/tools/memory.mjs claim <المعرّف>\`);
		const asks = openQuestions(m, project?.id);
		if (asks.length) d.out(\`\\nأسئلة تنتظر جوابه، \${asks.length}. ما يخص مهمتك منها فاسأله عنه في المحادثة، سؤالًا واحدًا في المرة:\\n\${asks.slice(0, 3).map(asking).join("\\n")}\\nإذا أجاب: \${TOOL} answer <السؤال> "كلامه كما قاله"\`);
		d.out(\`\\nفي النهاية: \${TOOL} end --did "..." --left "..." --next "..."\`);
		return 0;
	},
	work(d) {
		if (!one(d.a, "code")) throw new Refused("أين كود المشروع؟ --code <مجلد المستودع>");
		d.out(counted(d));
		return 0;
	},
	end(d) {
		const id = sessionId(d);
		if (!id) throw new Refused("لا توجد جلسة مفتوحة. ابدأ بـ start، أو أضف --session <معرّف>");
		const did = many(d.a, "did"), left = many(d.a, "left"), next = many(d.a, "next");
		if (!did.length) throw new Refused("اكتب ما أُنجز: --did \\"...\\"");
		let asks = [], offers = [], still = [];
		const saved = write(d, (m, files) => {
			const s = lookup(m, id, "session"), src = files.find((f) => f.path === s?.path)?.text;
			if (!s || !src) throw new Refused(\`لا توجد جلسة باسم \${id} على الفرع المشترك\`);
			const applied = many(d.a, "applied").map((x) => {
				const r = lookup(m, x, "rule");
				if (!r) throw new Refused(\`لا توجد قاعدة باسم \${x}\`);
				return r.id;
			});
			const agent = str(s.data.agent), fresh = (r) => Number(str(r.data.by) === agent && r.created >= str(s.data.started).slice(0, 10));
			asks = openQuestions(m, s.project).sort((a, b) => fresh(b) - fresh(a));
			still = answersLeft(m, s.project);
			offers = [...m.records.values()].filter((r) => r.status === "proposed" && fresh(r));
			return {
				message: signed(\`نهاية جلسة: \${s.title}\`, agent, id),
				files: { [s.path]: edited(m.schemas.get("session"), src, {
					status: "closed",
					ended: d.moment,
					did: [...strings(s.data.did), ...did],
					left,
					next,
					applied: [.../* @__PURE__ */ new Set([...strings(s.data.applied), ...applied])],
					...one(d.a, "url") ? { url: one(d.a, "url") } : {}
				}, d.today) },
				agent
			};
		});
		if (one(d.a, "code")) d.out(counted(d));
		if (d.repo.config("memory.session") === id) d.repo.config("memory.session", "");
		d.out(\`أُغلقت الجلسة \${id}\\n\${saved}\`);
		if (left.length === 0 && still.length) d.out(\`\\nبقي مما قاله \${still.length} لم يُنفّذ بعد:\\n\${still.slice(0, 5).map((q) => \`- \${q.title}  \${q.id}\`).join("\\n")}\\nنفّذت شيئًا منها؟ \${TOOL} done <المعرّف> --result "..."\`);
		if (asks[0]) d.out(\`\\nاختم ردك عليه بهذا السؤال، في سطر واحد:\\n\${asking(asks[0])}\\nإذا أجاب: \${TOOL} answer \${asks[0].id} "كلامه كما قاله"\${asks.length > 1 ? \`\\nوتنتظره في الموقع أسئلة أخرى، \${asks.length - 1}. اذكر عددها ولا تسردها.\` : ""}\`);
		if (offers.length) d.out(\`\\nمقترحات كتبتها وتنتظر موافقته، \${offers.length}. أخبره بها:\\n\${offers.slice(0, 5).map((r) => \`- \${r.title}  \${r.id}\`).join("\\n")}\\nإذا وافق: \${TOOL} approve <السجل> "كلامه كما قاله"\`);
		if (d.a.local !== true) {
			const to = line(d), { note, found } = publishLists(d, d.repo.sha(\`refs/remotes/origin/\${to}\`) || d.repo.sha(\`refs/heads/\${to}\`));
			if (note) d.out(note);
			if (found.length) d.out(\`\\nتعديلات خرجت عن الصلاحيات منذ آخر فحص:\\n\${breachText(found)}\`);
		}
		return 0;
	},
	context(d) {
		const files = d.repo.working(), c = context(d, memoryOf(files), files);
		if (d.a.json === true) d.out(JSON.stringify({
			tokens: c.tokens,
			budget: c.budget,
			given: c.given,
			left: c.left.map((x) => x.id),
			text: c.text
		}, null, 1));
		else d.out(\`\${c.text}\\n---\\nحوالي \${c.tokens} توكن (تقدير)، \${c.given.length} سجلًا.\${c.left.length ? \` لم يتسع لـ \${c.left.length}.\` : ""}\`);
		return 0;
	},
	rules(d) {
		const m = memoryOf(d.repo.working()), { project, domains } = target(d, m), t = one(d.a, "task") ? lookup(m, one(d.a, "task"), "task") : void 0, r = rulesFor(m, {
			today: d.today,
			...project ? { project: project.id } : {},
			domains,
			outputs: many(d.a, "output"),
			...one(d.a, "section") ? { section: one(d.a, "section") } : {},
			...t ? { task: t.id } : {}
		}), s = m.schemas.get("rule"), HOW = {
			exception: "استثناء معتمد",
			stronger: "أقوى نوعًا",
			narrower: "أخص",
			priority: "أعلى أولوية",
			newer: "أحدث",
			replaced: "حلّت محلها",
			same: "تقول الشيء نفسه"
		};
		d.out(r.holds.length ? r.holds.map((h) => \`\${nameOf(s, "kind", h.kind)}  \${h.rule.text.replace(/\\s+/g, " ")}\\n    \${h.why}، \${h.rule.id}\`).join("\\n") : "لا توجد تعليمات معتمدة لهذا العمل.");
		if (r.over.length) d.out(\`\\nلم يُعمل بها هنا:\\n\${r.over.map((o) => \`- \${o.rule.title} (\${o.rule.id}) بسبب \${o.by.id}: \${HOW[o.how]}\`).join("\\n")}\`);
		if (r.clashes.length) d.out(\`\\nتحتاج رأي صاحب الذاكرة:\\n\${r.clashes.map((c) => \`- \${c.a.id} و\${c.b.id} في «\${c.topic}»\`).join("\\n")}\`);
		if (r.offered.length) d.out(\`\\nمقترحة، ليست أوامر:\\n\${r.offered.map((o) => \`- \${o.title} (\${o.id})\`).join("\\n")}\`);
		return 0;
	},
	find(d) {
		const m = memoryOf(d.repo.working()), { project, domains } = target(d, m), homes = all(m, "project").map((p) => [\`\${folderOf(p.path)}/\`, p.id]), hits = find(m, d.a._.slice(1).join(" "), {
			...many(d.a, "type").length ? { types: many(d.a, "type") } : {},
			...project ? { project: project.id } : {},
			...domains[0] ? { domain: domains[0] } : {},
			...one(d.a, "status") ? { status: one(d.a, "status") } : {},
			...one(d.a, "who") ? { who: one(d.a, "who") } : {},
			...one(d.a, "tag") ? { tag: one(d.a, "tag") } : {}
		}, Number(one(d.a, "limit")) || 25, (path) => homes.find(([f]) => path.startsWith(f))?.[1] ?? "");
		if (d.a.json === true) d.out(JSON.stringify(hits.map((h) => ({
			id: h.rec?.id,
			path: h.path,
			line: h.line,
			title: h.title
		})), null, 1));
		else d.out(hits.length ? hits.map((h) => h.rec ? \`\${label(m, h.rec)}\\n    \${h.path}\` : \`\${h.title}  [ملف]\\n    \${h.path}:\${h.line}  \${h.text.replace(/\\s+/g, " ").slice(0, 140)}\`).join("\\n") : "لا نتائج.");
		return 0;
	},
	show(d) {
		const files = d.repo.working(), m = memoryOf(files), r = lookup(m, d.a._[1] ?? "");
		if (!r) throw new Refused(\`لا يوجد سجل باسم \${d.a._[1] ?? ""}\`);
		d.out(\`\${r.path}\\n\\n\${files.find((f) => f.path === r.path).text.trimEnd()}\`);
		const out = m.out.get(r.id) ?? [], back = m.back.get(r.id) ?? [];
		if (out.length) d.out(\`\\nيشير إلى:\\n\${out.map((t) => \`- \${label(m, m.records.get(t.to))}\`).join("\\n")}\`);
		if (back.length) d.out(\`\\nيشير إليه:\\n\${back.map((t) => \`- \${label(m, m.records.get(t.from))}\`).join("\\n")}\`);
		return 0;
	},
	list(d) {
		const m = memoryOf(d.repo.working()), type = d.a._[1] ?? "", { project } = target(d, m);
		if (!m.schemas.has(type)) throw new Refused(\`الأنواع: \${[...m.schemas.keys()].filter((k) => k !== "record").join("، ")}\`);
		const list = (project ? inProject(m, project.id).filter((r) => r.type === type) : all(m, type)).filter((r) => !one(d.a, "status") || r.status === one(d.a, "status"));
		d.out(list.map((r) => label(m, r)).join("\\n") || "لا شيء.");
		return 0;
	},
	kinds(d) {
		const m = memoryOf(d.repo.working()), s = m.schemas.get(d.a._[1] ?? "");
		if (!s) d.out([...m.schemas].filter(([k]) => k !== "record").map(([k, x]) => \`\${k.padEnd(10)} \${x.title}: \${x.description ?? ""}\`).join("\\n"));
		else d.out(\`\${s.title}: \${s.description ?? ""}\\n\\n\${Object.entries(s.properties ?? {}).map(([k, f]) => \`\${(s.required ?? []).includes(k) ? "*" : " "} \${k.padEnd(12)} \${f.title ?? ""}\${f.enum ? \` (\${f.enum.join(" | ")})\` : ""}\${f["x-body"] ? " [نص الملف، --body]" : ""}\${f.description ? \`. \${f.description}\` : ""}\`).join("\\n")}\\n\\n* مطلوب. القائمة تُكتب هكذا: field="أول|ثانٍ"\${s["x-owner"]?.length ? \`\\nلا يقررها إلا صاحب الذاكرة: \${s["x-owner"].join("، ")}\` : ""}\`);
		return 0;
	},
	queue(d) {
		const m = memoryOf(d.repo.working()), { project } = target(d, m), list = queue(m, d.moment, agentId(d, m, false), project?.id), words = said(m, project?.id);
		if (words) d.out(\`\${words}\\n\`);
		d.out(list.length ? list.map((t) => \`\${label(m, t)}\${t.data.sensitive === true && t.data.ok !== "given" ? "  (تنتظر الموافقة)" : ""}\`).join("\\n") : "لا مهام متاحة.");
		return 0;
	},
	new(d) {
		const type = d.a._[1] ?? "";
		let made = "";
		const saved = write(d, (m) => {
			if (!m.schemas.has(type)) throw new Refused(\`الأنواع: \${[...m.schemas.keys()].filter((k) => k !== "record").join("، ")}\`);
			const { project, domains } = target(d, m), joins = type === "agent", agent = joins ? \`agent-\${one(d.a, "slug")}\` : agentId(d, m, false), s = m.schemas.get(type), main = bodyField(s), v = values(m, type, many(d.a, "set")), x = draft(m, type, {
				title: one(d.a, "title"),
				...main && words(d.a) ? { [main]: words(d.a) } : {},
				...joins ? { may: [
					"read",
					"write",
					"propose",
					"claim"
				] } : {},
				...v
			}, {
				today: d.today,
				by: agent,
				spot: {
					...project ? { project: project.id } : {},
					...domains[0] ? { domain: domains[0] } : {},
					...one(d.a, "agent") ? { agent } : {}
				},
				...one(d.a, "slug") ? { slug: slugOf(one(d.a, "slug")) } : {}
			}), bad = x.faults.filter((f) => f.what !== "unknown");
			if (one(d.a, "slug") && (m.records.has(x.id) || m.names.has(x.id))) throw new Refused(\`المعرّف \${x.id} مستعمل\`);
			if (bad.length) throw new Refused(\`لم يُكتب:\\n\${bad.map((f) => \`- \${f.text}\`).join("\\n")}\`);
			made = \`\${x.id}\\n\${x.path}\`;
			return {
				message: signed(\`\${titleOf(s)}: \${one(d.a, "title").slice(0, 70)}\`, agent, sessionId(d)),
				files: { [x.path]: x.text },
				agent
			};
		});
		d.out(\`\${made}\\n\${saved}\`);
		return 0;
	},
	set(d) {
		const [, id, ...pairs] = d.a._;
		const saved = write(d, (m, files) => {
			const r = lookup(m, id ?? "");
			if (!r) throw new Refused(\`لا يوجد سجل باسم \${id ?? ""}\`);
			const s = m.schemas.get(r.type), main = bodyField(s), v = {
				...values(m, r.type, [...pairs, ...many(d.a, "set")]),
				...main && words(d.a) ? { [main]: words(d.a) } : {}
			}, text = edited(s, files.find((f) => f.path === r.path).text, v, d.today), now = memoryOf([...files.filter((f) => f.path !== r.path), {
				path: r.path,
				sha: "",
				text
			}]).records.get(r.id), bad = now ? faultsOf(s, main && now.body ? {
				...now.data,
				[main]: now.body
			} : now.data).filter((f) => f.what !== "unknown") : [];
			if (!now) throw new Refused("المعرّف والنوع لا يتغيران");
			if (bad.length) throw new Refused(\`لم يُكتب:\\n\${bad.map((f) => \`- \${f.text}\`).join("\\n")}\`);
			return {
				message: signed(\`\${titleOf(s)}: \${r.title.slice(0, 70)}\`, agentId(d, m, false), sessionId(d)),
				files: { [r.path]: text }
			};
		});
		d.out(saved || "لا تغيير.");
		return 0;
	},
	claim: (d) => work(d, "حجز", (m, t, agent) => claim(m, t, {
		agent,
		now: d.moment,
		hours: Number(one(d.a, "hours")) || d.config.claim_hours,
		session: sessionId(d)
	})),
	release: (d) => work(d, "إعادة إلى الانتظار", (m, t, agent) => settle(m, t, {
		agent,
		now: d.moment
	}, { to: "open" })),
	block: (d) => work(d, "توقفت", (m, t, agent) => settle(m, t, {
		agent,
		now: d.moment
	}, {
		to: "blocked",
		why: one(d.a, "why")
	})),
	done: (d) => /(?:^|\\/)N-\\d+(?:\\.md)?$/.test(d.a._[1] ?? "") || ["question", "idea"].some((t) => lookup(memoryOf(d.repo.working()), d.a._[1] ?? "", t)) ? acted(d) : work(d, "أُنجزت", (m, t, agent) => settle(m, t, {
		agent,
		now: d.moment
	}, {
		to: "done",
		result: one(d.a, "result")
	})),
	handoff(d) {
		let made = "";
		const saved = write(d, (m, files) => {
			const agent = agentId(d, m), t = one(d.a, "task") ? lookup(m, one(d.a, "task"), "task") : void 0, { project } = target(d, m), home = project?.id ?? t?.project ?? "", to = one(d.a, "to") ? lookup(m, one(d.a, "to"), "agent")?.id ?? "" : "any";
			if (one(d.a, "task") && !t) throw new Refused(\`لا توجد مهمة باسم \${one(d.a, "task")}\`);
			if (!to) throw new Refused(\`لا يوجد وكيل باسم \${one(d.a, "to")}\`);
			if (!home) throw new Refused("أضف --project أو --task");
			if (!many(d.a, "left").length) throw new Refused("اكتب ما بقي: --left \\"...\\"");
			const x = draft(m, "handoff", {
				title: one(d.a, "title") || \`تسليم: \${t?.title ?? m.records.get(home).title}\`,
				from: agent,
				to,
				task: t?.id ?? "",
				session: sessionId(d),
				did: many(d.a, "did"),
				left: many(d.a, "left"),
				beware: many(d.a, "beware"),
				by: agent
			}, {
				today: d.today,
				by: agent,
				spot: { project: home }
			}), put = {
				message: signed(x.data.title, agent, sessionId(d)),
				files: { [x.path]: x.text }
			};
			if (t) {
				const free = settle(m, t, {
					agent,
					now: d.moment
				}, { to: "open" });
				if (!refused(free) && t.status === "claimed") put.files[t.path] = edited(m.schemas.get("task"), files.find((f) => f.path === t.path).text, {
					...free,
					for: to === "any" ? "" : to
				}, d.today);
			}
			made = x.id;
			return {
				...put,
				agent
			};
		});
		d.out(\`\${made}\\n\${saved}\`);
		return 0;
	},
	accept(d) {
		let text = "";
		const saved = write(d, (m, files) => {
			const agent = agentId(d, m), h = lookup(m, d.a._[1] ?? "", "handoff");
			if (!h) throw new Refused(\`لا يوجد تسليم باسم \${d.a._[1] ?? ""}\`);
			if (h.status !== "waiting") throw new Refused(\`استلمه \${str(h.data.accepted_by) || "غيرك"}\`);
			if (str(h.data.to) && !["any", agent].includes(str(h.data.to))) throw new Refused(\`مخصص لـ \${str(h.data.to)}\`);
			const src = (p) => files.find((f) => f.path === p).text, put = {
				message: signed(\`استلام: \${h.title}\`, agent, sessionId(d)),
				files: { [h.path]: edited(m.schemas.get("handoff"), src(h.path), {
					status: "accepted",
					accepted_by: agent,
					accepted_at: d.moment
				}, d.today) }
			}, t = lookup(m, str(h.data.task), "task");
			if (t) {
				const c = claim(m, t, {
					agent,
					now: d.moment,
					hours: d.config.claim_hours,
					session: sessionId(d)
				});
				if (refused(c)) throw new Refused(\`المهمة \${t.id}: \${say(c)}\`);
				put.files[t.path] = edited(m.schemas.get("task"), src(t.path), c, d.today);
			}
			text = src(h.path);
			return {
				...put,
				agent
			};
		});
		d.out(\`\${text.trimEnd()}\\n\\n\${saved}\`);
		return 0;
	},
	approve: (d) => decided(d, true),
	reject: (d) => decided(d, false),
	answer(d) {
		const text = d.a._.slice(2).join(" ").trim();
		if (!text) throw new Refused("اكتب جوابه كما قاله: answer <سؤال> \\"...\\"");
		const saved = write(d, (m, files) => {
			const agent = agentId(d, m), q = lookup(m, d.a._[1] ?? "", "question");
			if (!q) throw new Refused(\`لا يوجد سؤال باسم \${d.a._[1] ?? ""}\`);
			if (["answered", "done"].includes(q.status)) throw new Refused(\`أُجيب من قبل: \${str(q.data.answer) || q.id}\`);
			return {
				message: signed(\`جواب: \${q.title.slice(0, 70)}\`, agent, sessionId(d)),
				files: { [q.path]: edited(m.schemas.get("question"), files.find((f) => f.path === q.path).text, answered(q, text, d.today, text, THERE), d.today) },
				agent
			};
		});
		d.out(\`سُجّل جوابه. إذا كان فيه قرار أو قاعدة فاكتبها في سجلها، ومصدرها كلامه.\\nوحين تنفذه: \${TOOL} done \${d.a._[1]} --result "ما فعلته وأين"\\n\${saved}\`);
		return 0;
	},
	check(d) {
		const at = one(d.a, "ref") || void 0, { bad, know } = problems(at ? d.repo.files(at) : d.repo.working(), d.repo.names(at));
		for (const b of bad) d.out(\`خطأ  \${b}\`);
		if (d.a.quiet !== true) for (const k of know) d.out(\`تنبيه  \${k}\`);
		d.out(bad.length ? \`\\n\${bad.length} أخطاء.\` : \`الذاكرة سليمة.\${know.length ? \` \${know.length} تنبيهات.\` : ""}\`);
		return bad.length ? 1 : 0;
	},
	guard(d) {
		const head = one(d.a, "head") || "HEAD";
		let base = one(d.a, "base");
		if (!base || /^0+$/.test(base) || !d.repo.sha(base)) base = d.repo.sha(\`\${head}~1\`);
		const found = guard(d, base, head);
		if (found.length) d.out(breachText(found));
		d.out(found.length ? \`\\n\${found.length} تعديلات تحتاج نظرًا.\` : "كل التعديلات داخل الصلاحيات.");
		return found.length ? 1 : 0;
	},
	stats(d) {
		const m = memoryOf(d.repo.working()), acts = d.repo.steps("", "HEAD"), s = sourced(m);
		d.out(\`السجلات: \${m.records.size}، والملفات الأخرى: \${m.docs.length}\`);
		d.out([...m.byType].map(([t, l]) => \`  \${pluralOf(m.schemas.get(t), t)}: \${l.length}\`).join("\\n"));
		d.out(\`لها مصدر مكتوب: \${s.with} من \${s.of}\`);
		d.out(\`\\nالتعديلات: \${acts.length}\`);
		for (const g of agentsNow(m, acts, d.config.owners, d.now, d.config.active_days)) d.out(\`  \${g.rec.title}: \${g.acts.length} تعديل، آخر اتصال \${g.lastContact ? g.lastContact.slice(0, 10) : "غير مسجل"}، آخر قراءة \${g.lastRead ? g.lastRead.slice(0, 10) : "غير مسجلة"}\`);
		d.out(\`\\nالنمو:\\n\${growth(m, d.today).map((x) => \`  \${x.month}: \${x.new} جديد، المجموع \${x.all}\`).join("\\n")}\`);
		const notes = notesOn(m, {
			today: d.today,
			now: d.moment,
			staleDays: d.config.stale_days
		});
		d.out(\`\\nينتظر صاحب الذاكرة: \${notes.filter((n) => n.need === "you").length}، ويستحق نظرة: \${notes.filter((n) => n.need === "look").length}\`);
		return 0;
	},
	index(d) {
		const ref = one(d.a, "ref");
		if (!one(d.a, "out")) {
			const head = d.repo.sha(ref || "HEAD"), { note, found } = publishLists(d, head);
			d.out(note || \`الفهارس على الفرع \${LISTS} من الإصدار \${head.slice(0, 7)}.\`);
			if (found.length) d.out(\`\\nتعديلات خرجت عن الصلاحيات منذ آخر فحص:\\n\${breachText(found)}\`);
			return note || found.length ? 1 : 0;
		}
		const to = resolve(d.cwd, one(d.a, "out")), files = indexes(memoryOf(ref ? d.repo.files(ref) : d.repo.working()), d.repo.sha(ref || "HEAD"), d.today);
		mkdirSync(to, { recursive: true });
		for (const [p, t] of Object.entries(files)) writeFileSync(join(to, p), t);
		d.out(\`\${Object.keys(files).join("، ")} في \${to}\`);
		return 0;
	},
	export(d) {
		const files = d.repo.working(), m = memoryOf(files), to = resolve(d.cwd, one(d.a, "out") || \`memory-\${d.today}.json\`);
		writeFileSync(to, \`\${JSON.stringify({
			format: d.config.format,
			name: d.config.name,
			made_from: d.repo.sha("HEAD"),
			made_on: d.today,
			records: [...m.records.values()].map((r) => ({
				...r.data,
				body: r.body,
				path: r.path
			})),
			files: files.filter((f) => !m.byPath.has(f.path)).map((f) => ({
				path: f.path,
				text: f.text
			}))
		}, null, 1)}\\n\`);
		d.out(\`\${m.records.size} سجلًا و\${files.length - m.records.size} ملفًا في \${to}\\nالصور والملفات غير النصية ليست فيه. النسخة الكاملة مع التاريخ: git bundle create memory.bundle --all\`);
		return 0;
	},
	hook(d) {
		const at = join(d.repo.dir, d.repo.ask([
			"rev-parse",
			"--git-path",
			"hooks"
		]) || ".git/hooks", "pre-push");
		if (existsSync(at) && !readFileSync(at, "utf8").includes("memory.mjs")) throw new Refused(\`يوجد فحص آخر في \${at}. أضف إليه بنفسك: node system/tools/memory.mjs check --quiet\`);
		mkdirSync(dirname(at), { recursive: true });
		writeFileSync(at, \`#!/bin/sh\\n# written by: node system/tools/memory.mjs hook\\ncd "$(git rev-parse --show-toplevel)" || exit 1\\nexec 1>&2\\nnode system/tools/memory.mjs check --quiet || exit 1\\nwhile read -r _ local _ remote; do\\n  case "$local" in *[!0]*) node system/tools/memory.mjs guard --base "$remote" --head "$local" || exit 1 ;; esac\\ndone\\n\`);
		chmodSync(at, 493);
		d.out("سيُفحص كل push من هذا الجهاز قبل خروجه.");
		return 0;
	},
	migrate(d) {
		const from = configOf(d.repo.working()).format;
		if (from >= 1) d.out(\`الصيغة \${from}، وهي الحالية. لا شيء يُنقل.\`);
		else throw new Refused(\`لا أعرف كيف أنقل من الصيغة \${from}\`);
		return 0;
	}
};
/** What the owner said has been done: a question that he answered, or one of his older notes. He reads there what became of it. */
function acted(d) {
	const word = d.a._[1] ?? "", result = one(d.a, "result").trim();
	if (!result) throw new Refused("اكتب ما فعلته ليقرأه صاحب الذاكرة: --result \\"ما تغيّر وأين، أو لماذا لم يلزم شيء\\"");
	let title = "";
	const saved = write(d, (m, files) => {
		const agent = agentId(d, m), q = lookup(m, word, "question");
		if (q) {
			if (q.status === "open") throw new Refused(\`لم يُجب عنه بعد. إذا أجابك في المحادثة: \${TOOL} answer \${q.id} "كلامه كما قاله"\`);
			if (q.status === "done") throw new Refused(\`نُفّذ من قبل: \${str(q.data.result) || q.id}\`);
			title = q.title;
			return {
				message: signed(\`نُفّذ جوابه: \${q.title.slice(0, 70)}\`, agent, sessionId(d)),
				files: { [q.path]: edited(m.schemas.get("question"), files.find((f) => f.path === q.path).text, carried(agent, result, d.today), d.today) },
				agent
			};
		}
		const idea = lookup(m, word, "idea");
		if (idea) {
			if (!["kept", "approved"].includes(idea.status)) throw new Refused(\`حالة هذه الفكرة: \${idea.status}. لا يُنفَّذ إلا ما حفظه صاحب الذاكرة أو اعتمده\`);
			title = idea.title;
			return {
				message: signed(\`نُفّذت فكرته: \${idea.title.slice(0, 70)}\`, agent, sessionId(d)),
				files: { [idea.path]: edited(m.schemas.get("idea"), files.find((f) => f.path === idea.path).text, {
					status: "done",
					result
				}, d.today) },
				agent
			};
		}
		const { project } = target(d, m), name = word.replace(/\\.md$/, ""), path = name.includes("/") ? \`\${name}.md\` : project ? \`\${folderOf(project.path)}/notes-to-claude/\${name}.md\` : "", note = files.find((f) => f.path === path);
		if (!note) throw new Refused(path ? \`لا يوجد ملف باسم \${path}\` : \`أضف --project، أو اكتب مسار الملاحظة كاملًا\`);
		title = path;
		const told = changeFront(note.text, {
			status: "done",
			replied: \`\${d.today} \${d.now.toTimeString().slice(0, 5)}\`
		}).trimEnd();
		return {
			message: signed(\`نُفّذت ملاحظته: \${path}\`, agent, sessionId(d)),
			files: { [path]: \`\${told}\\n\\n\${/^##\\s*رد Claude\\s*$/m.test(told) ? "" : "## رد Claude\\n\\n"}\${result}\\n\` },
			agent
		};
	});
	d.out(\`\${title}: نُفّذ\\n\${saved}\`);
	return 0;
}
function work(d, title, how) {
	let after = "";
	const saved = write(d, (m, files) => {
		const t = lookup(m, d.a._[1] ?? "", "task");
		if (!t) throw new Refused(\`لا توجد مهمة باسم \${d.a._[1] ?? ""}\`);
		const agent = agentId(d, m), x = how(m, t, agent);
		if (refused(x)) throw new Refused(say(x));
		const text = edited(m.schemas.get("task"), files.find((f) => f.path === t.path).text, x, d.today);
		after = \`\${t.title}: \${nameOf(m.schemas.get("task"), "status", x.status)}\${x.claim_until ? \` حتى \${str(x.claim_until)}\` : ""}\`;
		return {
			message: signed(\`\${title}: \${t.title}\`, agent, sessionId(d)),
			files: { [t.path]: text },
			agent
		};
	});
	d.out(\`\${after}\\n\${saved}\`);
	return 0;
}
function run(argv, w) {
	try {
		const a = parseArgs(argv), name = a._[0] ?? "";
		if (!name || a.help === true || name === "help") {
			w.out(HELP);
			return name || a.help === true ? 0 : 1;
		}
		const go = COMMANDS[name];
		if (!go) throw new Refused(\`لا أعرف الأمر \${name}. اكتب: node system/tools/memory.mjs help\`);
		const repo = new Repo(w.cwd);
		return go({
			...w,
			a,
			repo,
			config: readConfig(existsSync(join(repo.dir, "system/memory.json")) ? readFileSync(join(repo.dir, MARKER), "utf8") : void 0),
			today: localDay(w.now),
			moment: moment(w.now)
		});
	} catch (e) {
		if (e instanceof Refused) {
			w.out(e.message);
			return 1;
		}
		throw e;
	}
}
// tool/main.ts
process.exitCode = run(process.argv.slice(2), {
	cwd: process.cwd(),
	now: /* @__PURE__ */ new Date(),
	env: process.env,
	out: (s) => console.log(s)
});
export {};
`;export{e as default};