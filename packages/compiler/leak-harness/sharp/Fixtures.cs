using Hydris.Container;
using Hydris.Http;
using Hydris.Routing;

namespace Hydris.Leak;

[Handler]
public sealed class Fixtures
{
    [Get("/ssr/leak-component-app")]
    public Reply Component() => Reply.View("fixtures/LeakComponentApp");

    [Get("/ssr/leak-state-app")]
    public Reply State() => Reply.View("fixtures/LeakStateApp");

    [Get("/ssr/leak-store-app")]
    public Reply Store() => Reply.View("fixtures/LeakStoreApp");

    [Get("/ssr/leak-effect-app")]
    public Reply Effect() => Reply.View("fixtures/LeakEffectApp");

    [Get("/ssr/leak-props-app")]
    public Reply Props() => Reply.View("fixtures/LeakPropsApp");

    [Get("/ssr/leak-list-app")]
    public Reply List() => Reply.View("fixtures/LeakListApp");

    [Get("/ssr/leak-conditional-app")]
    public Reply Conditional() => Reply.View("fixtures/LeakConditionalApp");

    [Get("/nav-a")]
    public Reply NavA() => Reply.View("fixtures/LeakNavA");

    [Get("/nav-b")]
    public Reply NavB() => Reply.View("fixtures/LeakNavB");
}
