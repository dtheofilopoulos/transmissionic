const fs = require('fs')
const webpack = require('webpack')
const packageJson = fs.readFileSync('./package.json')
const version = JSON.parse(packageJson).version || 0
const NodePolyfillPlugin = require("node-polyfill-webpack-plugin")
module.exports = {
    // Relative paths, so the WebUI works from any folder
    // (e.g. /transmission/web/). Replaces the old prebuild script that
    // patched webpack's internals and broke on newer webpack versions.
    publicPath: '',
    transpileDependencies: ['@vue/reactivity'],
    productionSourceMap: false,
    configureWebpack: {
        plugins: [
            new webpack.DefinePlugin({
                'process.env.PACKAGE_VERSION': '"' + version + '"',
                'process.env.GITHUB_REPO': JSON.stringify(process.env.GITHUB_REPO || 'dtheofilopoulos/Transmissionic')
            }),
            // Node's crypto polyfill isn't needed (hashing uses Web Crypto or
            // the fallback in src/polyfills/webcrypto.ts) and pulls in the
            // vulnerable "elliptic" package.
            new NodePolyfillPlugin({ excludeAliases: ['crypto'], additionalAliases: ['process'] }),
            // Only the date languages the app speaks (moment ships 130).
            new webpack.ContextReplacementPlugin(/moment[/\\]locale$/, /^\.\/(cs|de-at|de|el|es|fr-ch|fr|hu|it|ko|nl|pl|pt-br|pt|ru|sk|uk|zh-cn|zh-tw)(\.js)?$/)
        ]
    }
}