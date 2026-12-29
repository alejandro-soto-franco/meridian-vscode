# Third-party renderer
The extension bundles the unmodified Graphviz JavaScript/WebAssembly renderer from
[@hpcc-js/wasm 2.20.0](https://www.npmjs.com/package/@hpcc-js/wasm/v/2.20.0),
licensed Apache-2.0; its license is copied into `out/vendor/HPCC-LICENSE`.
The corresponding wrapper/build source is available at
[HPCC Systems revision 7c8edd51ff7229d9ccb3264bba3485b89f3d2f0d](https://github.com/hpcc-systems/hpcc-js-wasm/tree/7c8edd51ff7229d9ccb3264bba3485b89f3d2f0d).

The embedded Graphviz engine reports version 12.1.0, licensed under the
Eclipse Public License 1.0, included here as `graphviz-12.1.0.txt`.
The corresponding Graphviz source is available at
[Graphviz 12.1.0](https://gitlab.com/graphviz/graphviz/-/tree/12.1.0);
the wrapper's [build configuration](https://github.com/hpcc-systems/hpcc-js-wasm/tree/7c8edd51ff7229d9ccb3264bba3485b89f3d2f0d/vcpkg-overlays/graphviz)
identifies its upstream version, source archive checksum and build changes.
These components retain their own licenses; Meridian's Apache-2.0 license
does not replace them.
