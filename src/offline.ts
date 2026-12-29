import * as vscode from "vscode";

// JSON within a script element must not be able to terminate that element.
export function scriptJson(value: unknown): string {
  return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, c =>
    "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
}
export const GRAPHVIZ_TOKEN = "__MERIDIAN_GRAPHVIZ_URI__";
export function offlineHtml(webview: vscode.Webview, extensionUri: vscode.Uri, html: string): string {
  const uri = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, "out", "vendor", "graphviz.mjs")).toString();
  // No remote origins, no external fonts, no navigation or form submissions.
  // The packaged WASM uses WebAssembly compilation inside the webview.
  const csp = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src ${webview.cspSource} 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'unsafe-inline'; img-src data:; font-src 'none'; connect-src 'none'; base-uri 'none'; form-action 'none'">`;
  return html.replace("<head>", "<head>" + csp).replaceAll(GRAPHVIZ_TOKEN, uri);
}

// Graphviz renders text and vector primitives. Reject active elements and strip
// URLs/events before inserting the generated SVG into a webview.
export const SVG_INSERT = `
function insertGraphSvg(target, svg) {
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
  const root = doc.documentElement;
  if (root.localName !== 'svg' || root.namespaceURI !== 'http://www.w3.org/2000/svg') throw new Error('Invalid SVG');
  const elements = new Set(['svg','g','a','title','desc','polygon','polyline','ellipse','circle','path','rect','line','text','tspan','defs','linearGradient','radialGradient','stop']);
  const attrs = new Set(['id','class','width','height','viewBox','transform','x','y','x1','x2','y1','y2','cx','cy','rx','ry','r','d','points','fill','fill-opacity','stroke','stroke-width','stroke-opacity','stroke-dasharray','stroke-linecap','stroke-linejoin','font-size','font-family','font-weight','font-style','text-anchor','opacity','offset','stop-color','stop-opacity','gradientUnits','gradientTransform']);
  for (const node of [root, ...root.querySelectorAll('*')]) {
    if (node.namespaceURI !== root.namespaceURI || !elements.has(node.localName)) { node.remove(); continue; }
    for (const attr of [...node.attributes]) {
      if (!attrs.has(attr.name) || /url\\s*\\(/i.test(attr.value)) node.removeAttributeNode(attr);
    }
  }
  target.replaceChildren(document.importNode(root,true));
}`;
