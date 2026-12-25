// ==UserScript==
// @name         X贴文浏览量恢复显示
// @namespace    http://tampermonkey.net/
// @version      1.0.4
// @description  在 X 的 For You（为你推荐）和 Following（正在关注）等时间线推文底部重新显示总浏览量（Views），直接复用原生操作按钮 DOM 结构实现像素级一致
// @author      孙布斯
// @match        https://x.com/*
// @match        https://twitter.com/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    const viewsCache = new Map();

    // 1. 拦截 fetch / XHR 响应，提取 GraphQL 返回的 views.count
    function extractViewsFromObject(obj, depth = 0) {
        if (!obj || typeof obj !== 'object' || depth > 25) return;

        if (obj.rest_id && obj.views && obj.views.count !== undefined) {
            viewsCache.set(String(obj.rest_id), String(obj.views.count));
        }
        if (obj.legacy && obj.legacy.id_str && obj.views && obj.views.count !== undefined) {
            viewsCache.set(String(obj.legacy.id_str), String(obj.views.count));
        }

        if (Array.isArray(obj)) {
            for (let i = 0; i < obj.length; i++) {
                extractViewsFromObject(obj[i], depth + 1);
            }
        } else {
            for (const key in obj) {
                if (Object.prototype.hasOwnProperty.call(obj, key)) {
                    extractViewsFromObject(obj[key], depth + 1);
                }
            }
        }
    }

    const origFetch = window.fetch;
    window.fetch = async function (...args) {
        const response = await origFetch.apply(this, args);
        try {
            const url = typeof args[0] === 'string' ? args[0] : (args[0] && args[0].url) || '';
            if (url.includes('/graphql/') || url.includes('Timeline') || url.includes('Tweet')) {
                const clone = response.clone();
                clone.json().then(data => {
                    extractViewsFromObject(data);
                    scheduleRender();
                }).catch(() => {});
            }
        } catch (e) {}
        return response;
    };

    const origOpen = XMLHttpRequest.prototype.open;
    const origSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function (method, url, ...rest) {
        this._xUrl = url;
        return origOpen.apply(this, [method, url, ...rest]);
    };
    XMLHttpRequest.prototype.send = function (...args) {
        this.addEventListener('load', function () {
            try {
                if (this._xUrl && (this._xUrl.includes('/graphql/') || this._xUrl.includes('Timeline'))) {
                    const data = JSON.parse(this.responseText);
                    extractViewsFromObject(data);
                    scheduleRender();
                }
            } catch (e) {}
        });
        return origSend.apply(this, args);
    };

    // 2. 兜底方案：从 DOM 节点的 React Fiber 中读取推文数据
    function getViewsFromReactFiber(articleEl) {
        const fiberKey = Object.keys(articleEl).find(k => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$'));
        if (!fiberKey) return null;

        let curr = articleEl[fiberKey];
        let steps = 0;
        while (curr && steps < 40) {
            const props = curr.memoizedProps;
            if (props) {
                const tweet = props.tweet || (props.item && props.item.content && props.item.content.tweet) || props.data;
                if (tweet && tweet.views && tweet.views.count !== undefined) {
                    if (tweet.rest_id) viewsCache.set(String(tweet.rest_id), String(tweet.views.count));
                    return String(tweet.views.count);
                }
            }
            curr = curr.return;
            steps++;
        }
        return null;
    }

    // 3. 格式化数字（贴近 X 原生风格）
    function formatCount(numStr) {
        const num = Number(numStr);
        if (isNaN(num)) return numStr;
        const lang = document.documentElement.lang || 'en';
        if (lang.startsWith('zh')) {
            if (num >= 100000000) return (num / 100000000).toFixed(1).replace(/\.0$/, '') + '亿';
            if (num >= 10000) return (num / 10000).toFixed(1).replace(/\.0$/, '') + '万';
            return num.toLocaleString();
        }
        if (num >= 1000000) return (num / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
        if (num >= 1000) return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
        return num.toLocaleString();
    }

    function getTweetStatusInfo(article) {
        const timeEl = article.querySelector('time');
        const linkEl = timeEl ? timeEl.closest('a[href*="/status/"]') : article.querySelector('a[href*="/status/"]');
        if (!linkEl) return null;
        const href = linkEl.getAttribute('href');
        const match = href.match(/\/status\/(\d+)/);
        if (!match) return null;
        return {
            tweetId: match[1],
            analyticsUrl: `${href.split('?')[0]}/analytics`
        };
    }

    // 4. 直接克隆左侧原生按钮（reply / retweet / like）的完整结构，实现 100% 像素级一致
    function injectViewsToArticle(article) {
        const actionGroup = article.querySelector('div[role="group"]');
        if (!actionGroup) return;

        // 推文详情页主推文底部本身已有原生浏览量或顶部已有“X查看”时跳过
        const existingAnalytics = actionGroup.querySelector('a[href*="/analytics"]');
        if (existingAnalytics && existingAnalytics.textContent.trim().length > 0 && !existingAnalytics.dataset.xViewsInjected) {
            return;
        }

        const statusInfo = getTweetStatusInfo(article);
        if (!statusInfo) return;

        let rawCount = viewsCache.get(statusInfo.tweetId);
        if (!rawCount) {
            rawCount = getViewsFromReactFiber(article);
        }
        if (!rawCount) return;

        const formatted = formatCount(rawCount);
        let badge = actionGroup.querySelector('[data-x-views-injected="true"]');

        if (badge) {
            const textEl = badge.querySelector('.x-views-count-text');
            if (textEl && textEl.textContent !== formatted) {
                textEl.textContent = formatted;
            }
            return;
        }

        // 找到左侧的点赞按钮作为 1:1 克隆模板（也可以是 reply / retweet）
        const refBtn = actionGroup.querySelector('[data-testid="like"], [data-testid="unlike"], [data-testid="reply"], [data-testid="retweet"]');
        if (!refBtn || !refBtn.parentElement) return;

        const refSlot = refBtn.parentElement;
        // 克隆整个外层格子 (class="css-g5y9jx r-18u37iz r-1h0z5md r-13awgt0")
        badge = refSlot.cloneNode(true);
        badge.dataset.xViewsInjected = 'true';

        // 将克隆的 <button> 替换为 <a> 链接，保留所有原生 class 和内部结构
        const clonedBtn = badge.querySelector('button');
        if (!clonedBtn) return;

        const link = document.createElement('a');
        link.className = clonedBtn.className;
        link.href = statusInfo.analyticsUrl;
        link.setAttribute('role', 'link');
        link.setAttribute('aria-label', `${rawCount} Views`);
        link.title = `总浏览量: ${Number(rawCount).toLocaleString()}`;
        link.style.textDecoration = 'none';
        link.innerHTML = clonedBtn.innerHTML;
        clonedBtn.replaceWith(link);

        // 替换 SVG 路径为 X 原生柱状图（Views）路径，保留原有 SVG 的全部原生 class（如 r-4qtqp9 r-yyyyoo r-1xvli5t r-1hdv0qi）
        const svg = link.querySelector('svg');
        if (svg) {
            svg.setAttribute('viewBox', '0 0 24 24');
            svg.innerHTML = '<g><path d="M8.75 21V3h2v18h-2zM18 21V8.5h2V21h-2zM4 21l.004-10h2L6 21H4zm9.248 0v-7h2v7h-2z"></path></g>';
        }

        // 获取带 r-37j5jr 字体的内层主容器，确保默认颜色为原生 rgb(83, 100, 113)（即便原按钮是已点赞的粉色也还原为灰色）
        const innerDirDiv = link.querySelector('div[dir="ltr"]');
        const hoverBgCircle = innerDirDiv ? innerDirDiv.querySelector('div.r-sdzlij') : null;
        const defaultColor = 'rgb(83, 100, 113)';
        const activeBlue = 'rgb(29, 155, 240)';

        if (innerDirDiv) {
            innerDirDiv.style.color = defaultColor;
            innerDirDiv.style.transition = 'color 0.15s ease';
        }
        if (hoverBgCircle) {
            hoverBgCircle.style.transition = 'background-color 0.15s ease';
        }

        link.addEventListener('mouseenter', () => {
            if (innerDirDiv) innerDirDiv.style.color = activeBlue;
            if (hoverBgCircle) hoverBgCircle.style.backgroundColor = 'rgba(29, 155, 240, 0.1)';
        });
        link.addEventListener('mouseleave', () => {
            if (innerDirDiv) innerDirDiv.style.color = defaultColor;
            if (hoverBgCircle) hoverBgCircle.style.backgroundColor = 'rgba(0, 0, 0, 0)';
        });
        link.addEventListener('click', (e) => {
            e.stopPropagation();
        });

        // 填充原生数字容器（处理原按钮数字为 0 时内部为空的情况）
        const transitionContainer = link.querySelector('[data-testid="app-text-transition-container"]');
        if (transitionContainer) {
            transitionContainer.removeAttribute('data-testid');
            // 确保内部三层原生 span 结构完整（即便被克隆的按钮当前赞数为 0）
            let outerSpan = transitionContainer.querySelector('span');
            if (!outerSpan) {
                outerSpan = document.createElement('span');
                outerSpan.className = 'css-1jxf684 r-1ttztb7 r-qvutc0 r-poiln3 r-n6v787 r-1cwl3u0 r-1k6nrdp r-n7gxbd';
                transitionContainer.appendChild(outerSpan);
            }
            let innerSpan = outerSpan.querySelector('span');
            if (!innerSpan) {
                innerSpan = document.createElement('span');
                innerSpan.className = 'css-1jxf684 r-bcqeeo r-1ttztb7 r-qvutc0 r-poiln3';
                outerSpan.appendChild(innerSpan);
            }
            innerSpan.classList.add('x-views-count-text');
            innerSpan.textContent = formatted;
        }

        // 插入到点赞按钮右侧
        const likeBtn = actionGroup.querySelector('[data-testid="like"], [data-testid="unlike"]');
        const insertAfterSlot = likeBtn ? likeBtn.parentElement : refSlot;
        if (insertAfterSlot && insertAfterSlot.nextSibling) {
            actionGroup.insertBefore(badge, insertAfterSlot.nextSibling);
        } else {
            actionGroup.appendChild(badge);
        }
    }

    function processAllTweets() {
        const articles = document.querySelectorAll('article[data-testid="tweet"]');
        for (let i = 0; i < articles.length; i++) {
            injectViewsToArticle(articles[i]);
        }
    }

    let renderTimer = null;
    function scheduleRender() {
        if (renderTimer) return;
        renderTimer = requestAnimationFrame(() => {
            renderTimer = null;
            processAllTweets();
        });
    }

    window.addEventListener('DOMContentLoaded', () => {
        processAllTweets();
        const observer = new MutationObserver(() => {
            scheduleRender();
        });
        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    });
})();