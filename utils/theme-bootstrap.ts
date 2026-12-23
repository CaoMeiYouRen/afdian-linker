/**
 * 首屏主题引导脚本：hydration 前根据 cookie 应用根元素 class / data-scheme，避免暗色闪烁。
 * 逻辑与 assets/caomei-theme.css 的 light/dark/data-scheme 作用域配合。
 */
export function getThemeBootstrapScript(): string {
    return `(function(){try{var root=document.documentElement;var forced=root.getAttribute('data-theme-forced')||'auto';var mode=forced;if(forced==='auto'){var match=document.cookie.match(/(?:^|; *)afdian_theme=([^;]*)(?:;|$)/);var raw=match?match[1]:'';var normalized=raw.trim().toLowerCase();mode=(normalized==='light'||normalized==='dark'||normalized==='auto')?normalized:'auto';}root.classList.remove('light','dark');if(mode==='auto'){root.setAttribute('data-scheme','auto');}else{root.removeAttribute('data-scheme');root.classList.add(mode);}}catch(e){}})();`
}
