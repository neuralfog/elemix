using System.Text;
using Hydris.Http;

namespace Hydris.Dev;

internal static class LiveReload {
    internal const string ClientPath = "/_hydris/dev/client.js";
    internal const string PollPath = "/_hydris/dev/poll";

    private static readonly byte[] BodyClose = "</body>"u8.ToArray();

    private const string Script =
        """
        const tag = document.querySelector('script[data-hydris-dev]');
        if (tag && !window.__hydrisDev) {
            window.__hydrisDev = true;
            const [id, rendered] = tag.dataset.hydrisDev.split(':');
            const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
            let version = Number(rendered);
            for (;;) {
                try {
                    const response = await fetch(`/_hydris/dev/poll?id=${id}&v=${version}`, { cache: 'no-store' });
                    if (!response.ok) throw new Error(String(response.status));
                    const state = await response.json();
                    if (state.id !== id || state.v !== version) {
                        const key = `${state.id}:${state.v}`;
                        if (sessionStorage.getItem('hydris-dev') !== key) {
                            sessionStorage.setItem('hydris-dev', key);
                            location.reload();
                            break;
                        }
                        version = state.v;
                    }
                } catch {
                    await wait(150);
                }
            }
        }
        """;

    internal static byte[] Inject(byte[] html, string id, int version) {
        var tag = Encoding.UTF8.GetBytes($"<script type=\"module\" src=\"{ClientPath}\" data-hydris-dev=\"{id}:{version}\"></script>");
        var at = html.AsSpan().LastIndexOf(BodyClose);
        if (at < 0)
            at = html.Length;
        var composed = new byte[html.Length + tag.Length];
        Array.Copy(html, 0, composed, 0, at);
        tag.CopyTo(composed, at);
        Array.Copy(html, at, composed, at + tag.Length, html.Length - at);
        return composed;
    }

    internal static Reply Client() =>
        Reply.Text(Script)
            .Header("Content-Type", "text/javascript; charset=utf-8")
            .Header("Cache-Control", "no-store");
}
