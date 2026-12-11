using Hydris.Container;
using Hydris.Http;
using Hydris.Routing;

namespace Hydris.Harness;

[ViewData]
public sealed partial record NavData(string Title, string Page);

[ViewData]
public sealed partial record VdNavData(string Label);

[ViewData]
public sealed partial record VUser(string Name);

[ViewData]
public sealed partial record VData(string Title, VUser User, int Count);

[ViewData]
public sealed partial record StartData(int Start);

[ViewData]
public sealed partial record LatePropData(string SiteVersion);

[ViewData]
public sealed partial record RichObj(string A, int B);

[ViewData]
public sealed partial record RichDeep(string Value);

[ViewData]
public sealed partial record RichNested(RichDeep Deep);

[ViewData]
public sealed partial record RichRow(int Id, string Label);

[ViewData]
public sealed partial record RichData(
    string Str, int Num, bool Bool, string? Nil,
    string[] Tags, int[] Scores, RichObj Obj, RichNested Nested, RichRow[] Rows);

[Handler]
public sealed class Fixtures {
    [Get("/nav-redirect")]
    public Reply NavRedirect() => Reply.Redirect("/nav-about-app");

    [Get("/nav-home-app")]
    public Reply NavHomeApp() => Reply.View("fixtures/NavHomeApp", new NavData("Home", "home"));

    [Get("/nav-about-app")]
    public Reply NavAboutApp() => Reply.View("fixtures/NavAboutApp", new NavData("About", "about"));

    [Get("/vd-nav-a")]
    public Reply VdNavA() => Reply.View("fixtures/VdNavApp", new VdNavData("Alpha"));

    [Get("/vd-nav-b")]
    public Reply VdNavB() => Reply.View("fixtures/VdNavApp", new VdNavData("Beta"));

    [Get("/scroll-nav-a")]
    public Reply ScrollNavAApp() => Reply.View("fixtures/ScrollNavAApp");

    [Get("/scroll-nav-b")]
    public Reply ScrollNavBApp() => Reply.View("fixtures/ScrollNavBApp");

    [Get("/shadow-nav-redirect")]
    public Reply ShadowNavRedirect() => Reply.Redirect("/shadow-nav-about");

    [Get("/shadow-nav-home")]
    public Reply ShadowNavHomeApp() => Reply.View("fixtures/ShadowNavHomeApp", new NavData("Home", "home"));

    [Get("/shadow-nav-about")]
    public Reply ShadowNavAboutApp() => Reply.View("fixtures/ShadowNavAboutApp", new NavData("About", "about"));

    [Get("/code-tabs-app")]
    public Reply CodeTabsApp() => Reply.View("fixtures/CodeTabsApp");

    [Get("/html-directive-app")]
    public Reply HtmlDirectiveApp() => Reply.View("fixtures/HtmlDirectiveApp");

    [Get("/delegation-sweep-app")]
    public Reply DelegationSweepApp() => Reply.View("fixtures/DelegationSweepApp");

    [Get("/multi-root-delegation-app")]
    public Reply MultiRootDelegationApp() => Reply.View("fixtures/MultiRootDelegationApp");

    [Get("/context/:id")]
    public Reply ContextApp() => Reply.View("fixtures/ContextApp");

    [Get("/actions-app")]
    public Reply ActionsApp() => Reply.View("fixtures/ActionsApp");

    [Get("/null-guard-app")]
    public Reply NullGuardApp() => Reply.View("fixtures/NullGuardApp");

    [Get("/empty-trailing-hole-app")]
    public Reply EmptyTrailingHoleApp() => Reply.View("fixtures/EmptyTrailingHoleApp");

    [Get("/cross-run-holes-app")]
    public Reply CrossRunHolesApp() => Reply.View("fixtures/CrossRunHolesApp");

    [Get("/structural-sibling-app")]
    public Reply StructuralSiblingApp() => Reply.View("fixtures/StructuralSiblingApp");

    [Get("/emoji-prefix-app")]
    public Reply EmojiPrefixApp() => Reply.View("fixtures/EmojiPrefixApp");

    [Get("/delete-prop-app")]
    public Reply DeletePropApp() => Reply.View("fixtures/DeletePropApp");

    [Get("/root-array-app")]
    public Reply RootArrayApp() => Reply.View("fixtures/RootArrayApp");

    [Get("/fragment-row-app")]
    public Reply FragmentRowApp() => Reply.View("fixtures/FragmentRowApp");

    [Get("/template-hole-app")]
    public Reply TemplateHoleApp() => Reply.View("fixtures/TemplateHoleApp");

    [Get("/fragment-hole-app")]
    public Reply FragmentHoleApp() => Reply.View("fixtures/FragmentHoleApp");

    [Get("/prop-safe-app")]
    public Reply PropSafeApp() => Reply.View("fixtures/PropSafeApp");

    [Get("/mx-sibling-holes")]
    public Reply MxSiblingHoles() => Reply.View("fixtures/MxSiblingHoles");

    [Get("/mx-nested-conditional")]
    public Reply MxNestedConditional() => Reply.View("fixtures/MxNestedConditional");

    [Get("/mx-conditional-churn")]
    public Reply MxConditionalChurn() => Reply.View("fixtures/MxConditionalChurn");

    [Get("/mx-live-child-teardown")]
    public Reply MxLiveChildTeardown() => Reply.View("fixtures/MxLiveChildTeardown");

    [Get("/mx-adjacent-holes")]
    public Reply MxAdjacentHoles() => Reply.View("fixtures/MxAdjacentHoles");

    [Get("/mx-user-data-t")]
    public Reply MxUserDataT() => Reply.View("fixtures/MxUserDataT");

    [Get("/mx-raw-text-holes")]
    public Reply MxRawTextHoles() => Reply.View("fixtures/MxRawTextHoles");

    [Get("/mx-two-cards")]
    public Reply MxTwoCards() => Reply.View("fixtures/MxTwoCards");

    [Get("/mx-ssr-styles")]
    public Reply MxSsrStyles() => Reply.View("fixtures/MxSsrStyles");

    [Get("/mx-optional-handler")]
    public Reply MxOptionalHandler() => Reply.View("fixtures/MxOptionalHandler");

    [Get("/mx-text-hole")]
    public Reply MxTextHole() => Reply.View("fixtures/MxTextHole");

    [Get("/mx-type-flip")]
    public Reply MxTypeFlip() => Reply.View("fixtures/MxTypeFlip");

    [Get("/mx-attr-hole")]
    public Reply MxAttrHole() => Reply.View("fixtures/MxAttrHole");

    [Get("/mx-hole-in-hole")]
    public Reply MxHoleInHole() => Reply.View("fixtures/MxHoleInHole");

    [Get("/mx-list-transitions")]
    public Reply MxListTransitions() => Reply.View("fixtures/MxListTransitions");

    [Get("/mx-list-of-components")]
    public Reply MxListOfComponents() => Reply.View("fixtures/MxListOfComponents");

    [Get("/mx-list-in-conditional")]
    public Reply MxListInConditional() => Reply.View("fixtures/MxListInConditional");

    [Get("/mx-conditional-in-row")]
    public Reply MxConditionalInRow() => Reply.View("fixtures/MxConditionalInRow");

    [Get("/mx-component-prop")]
    public Reply MxComponentProp() => Reply.View("fixtures/MxComponentProp");

    [Get("/mx-deep-nest")]
    public Reply MxDeepNest() => Reply.View("fixtures/MxDeepNest");

    [Get("/mx-render-list")]
    public Reply MxRenderList() => Reply.View("fixtures/MxRenderList");

    [Get("/mx-render-bindings")]
    public Reply MxRenderBindings() => Reply.View("fixtures/MxRenderBindings");

    [Get("/mx-render-nested")]
    public Reply MxRenderNested() => Reply.View("fixtures/MxRenderNested");

    [Get("/mx-render-conditional")]
    public Reply MxRenderConditional() => Reply.View("fixtures/MxRenderConditional");

    [Get("/mx-render-effect")]
    public Reply MxRenderEffect() => Reply.View("fixtures/MxRenderEffect");

    [Get("/view-data-app")]
    public Reply ViewDataApp() =>
        Reply.View("fixtures/ViewDataApp", new VData("Hello viewData", new VUser("Ada"), 3));

    [Get("/view-data-store-app")]
    public Reply ViewDataStoreApp() =>
        Reply.View("fixtures/ViewDataStoreApp", new StartData(5));

    [Get("/view-data-rich-app")]
    public Reply ViewDataRichApp() => Reply.View("fixtures/ViewDataRichApp", new RichData(
        "hello", 42, true, null,
        ["a", "b", "c"], [1, 2, 3, 4],
        new RichObj("x", 7),
        new RichNested(new RichDeep("buried")),
        [new RichRow(1, "one"), new RichRow(2, "two")]));


    [Get("/counter-app")]
    public Reply CounterApp() => Reply.View("fixtures/CounterApp");

    [Get("/nav-store-a")]
    public Reply NavStoreAApp() => Reply.View("fixtures/NavStoreAApp");

    [Get("/nav-store-b")]
    public Reply NavStoreBApp() => Reply.View("fixtures/NavStoreBApp");

    [Get("/nav-state-a")]
    public Reply NavStateAApp() => Reply.View("fixtures/NavStateAApp");

    [Get("/nav-state-b")]
    public Reply NavStateBApp() => Reply.View("fixtures/NavStateBApp");

    [Get("/document-page-app")]
    public Reply DocumentPageApp() => Reply.View("fixtures/DocumentPageApp");

    [Get("/before-mount-app")]
    public Reply BeforeMountApp() => Reply.View("fixtures/BeforeMountApp");

    [Get("/before-mount-store-app")]
    public Reply BeforeMountStoreApp() => Reply.View("fixtures/BeforeMountStoreApp");

    [Get("/attr-app")]
    public Reply AttrApp() => Reply.View("fixtures/AttrApp");

    [Get("/async-app")]
    public Reply AsyncApp() => Reply.View("fixtures/AsyncApp");

    [Get("/verbs-panel-app")]
    public Reply VerbsPanelApp() => Reply.View("fixtures/VerbsPanelApp");

    [Get("/bench-app")]
    public Reply BenchApp() => Reply.View("fixtures/BenchApp");

    [Get("/slot-app")]
    public Reply SlotApp() => Reply.View("fixtures/SlotApp");

    [Get("/slot-card")]
    public Reply SlotCard() => Reply.View("fixtures/SlotCard");

    [Get("/slot-holes-app")]
    public Reply SlotHolesApp() => Reply.View("fixtures/SlotHolesApp");

    [Get("/slot-text-app")]
    public Reply SlotTextApp() => Reply.View("fixtures/SlotTextApp");

    [Get("/hover-tip-app")]
    public Reply HoverTipApp() => Reply.View("fixtures/HoverTipApp");

    [Get("/inline-this-app")]
    public Reply InlineThisApp() => Reply.View("fixtures/InlineThisApp");

    [Get("/nested-region-app")]
    public Reply NestedRegionApp() => Reply.View("fixtures/NestedRegionApp");

    [Get("/icon-button-app")]
    public Reply IconButtonApp() => Reply.View("fixtures/IconButtonApp");

    [Get("/twin-list-app")]
    public Reply TwinListApp() => Reply.View("fixtures/TwinListApp");

    [Get("/multi-root-row-app")]
    public Reply MultiRootRowApp() => Reply.View("fixtures/MultiRootRowApp");

    [Get("/when-else-app")]
    public Reply WhenElseApp() => Reply.View("fixtures/WhenElseApp");

    [Get("/conditional-app")]
    public Reply ConditionalApp() => Reply.View("fixtures/ConditionalApp");

    [Get("/match-app")]
    public Reply MatchApp() => Reply.View("fixtures/MatchApp");

    [Get("/model-app")]
    public Reply ModelApp() => Reply.View("fixtures/ModelApp");

    [Get("/model-forward-app")]
    public Reply ModelForwardApp() => Reply.View("fixtures/ModelForwardApp");

    [Get("/model-deep-app")]
    public Reply ModelDeepApp() => Reply.View("fixtures/ModelDeepApp");

    [Get("/reset-probe")]
    public Reply ResetProbe() => Reply.View("fixtures/ResetProbe");

    [Get("/reset-probe-light")]
    public Reply ResetProbeLight() => Reply.View("fixtures/ResetProbeLight");

    [Get("/reset-mixed")]
    public Reply ResetMixed() => Reply.View("fixtures/ResetMixed");

    [Get("/card-list-app")]
    public Reply CardListApp() => Reply.View("fixtures/CardListApp");

    [Get("/chat-app")]
    public Reply ChatApp() => Reply.View("fixtures/ChatApp");

    [Get("/client-only-app")]
    public Reply ClientOnlyApp() => Reply.View("fixtures/ClientOnlyApp");

    [Get("/class-state-app")]
    public Reply ClassStateApp() => Reply.View("fixtures/ClassStateApp");

    [Get("/collection-app")]
    public Reply CollectionApp() => Reply.View("fixtures/CollectionApp");

    [Get("/custom-event-app")]
    public Reply CustomEventApp() => Reply.View("fixtures/CustomEventApp");

    [Get("/deep-inheritance-app")]
    public Reply DeepLeaf() => Reply.View("fixtures/DeepInheritanceApp@DeepLeaf");

    [Get("/deep-state-app")]
    public Reply DeepStateApp() => Reply.View("fixtures/DeepStateApp");

    [Get("/derived-app")]
    public Reply DerivedApp() => Reply.View("fixtures/DerivedApp");

    [Get("/direct-app")]
    public Reply DirectApp() => Reply.View("fixtures/DirectApp");

    [Get("/dynamic-child-app")]
    public Reply DynamicChildApp() => Reply.View("fixtures/DynamicChildApp");

    [Get("/effect-app")]
    public Reply EffectApp() => Reply.View("fixtures/EffectApp");

    [Get("/form-app")]
    public Reply FormApp() => Reply.View("fixtures/FormApp");

    [Get("/inheritance-app")]
    public Reply InheritDerived() => Reply.View("fixtures/InheritanceApp@InheritDerived");

    [Get("/interp-app")]
    public Reply InterpApp() => Reply.View("fixtures/InterpApp");

    [Get("/scss-app")]
    public Reply ScssApp() => Reply.View("fixtures/ScssApp");

    [Get("/method-app")]
    public Reply MethodApp() => Reply.View("fixtures/MethodApp");

    [Get("/method-helper-app")]
    public Reply MethodHelperApp() => Reply.View("fixtures/MethodHelperApp");

    [Get("/multi-root-app")]
    public Reply MultiRootApp() => Reply.View("fixtures/MultiRootApp");

    [Get("/lifecycle-app")]
    public Reply LifecycleApp() => Reply.View("fixtures/LifecycleApp");

    [Get("/lorem-app1k")]
    public Reply LoremApp1k() => Reply.View("fixtures/LoremApp1k");

    [Get("/lorem-app10k")]
    public Reply LoremApp10k() => Reply.View("fixtures/LoremApp10k");

    [Get("/lorem-styled1k")]
    public Reply LoremStyled1k() => Reply.View("fixtures/LoremStyled1k");

    [Get("/lorem-styled10k")]
    public Reply LoremStyled10k() => Reply.View("fixtures/LoremStyled10k");

    [Get("/lorem-nested1k")]
    public Reply LoremNested1k() => Reply.View("fixtures/LoremNested1k");

    [Get("/lorem-nested10k")]
    public Reply LoremNested10k() => Reply.View("fixtures/LoremNested10k");

    [Get("/multi-state-app")]
    public Reply MultiStateApp() => Reply.View("fixtures/MultiStateApp");

    [Get("/nested-app")]
    public Reply NestedApp() => Reply.View("fixtures/NestedApp");

    [Get("/nested-template-app")]
    public Reply NestedTemplateApp() => Reply.View("fixtures/NestedTemplateApp");

    [Get("/no-shadow-app")]
    public Reply NoShadowApp() => Reply.View("fixtures/NoShadowApp");

    [Get("/panel-app")]
    public Reply PanelApp() => Reply.View("fixtures/PanelApp");

    [Get("/param-helper")]
    public Reply RowList() => Reply.View("fixtures/ParamHelper@RowList");

    [Get("/pragma-app")]
    public Reply PragmaApp() => Reply.View("fixtures/PragmaApp");

    [Get("/primitive-state-app")]
    public Reply PrimitiveStateApp() => Reply.View("fixtures/PrimitiveStateApp");

    [Get("/profile-app")]
    public Reply ProfileApp() => Reply.View("fixtures/ProfileApp");

    [Get("/props-app")]
    public Reply PropsApp() => Reply.View("fixtures/PropsApp");

    [Get("/rating-input")]
    public Reply RatingInput() => Reply.View("fixtures/RatingInput");

    [Get("/raw-app")]
    public Reply RawApp() => Reply.View("fixtures/RawApp");

    [Get("/ref-app")]
    public Reply RefApp() => Reply.View("fixtures/RefApp");

    [Get("/ref-prop-app")]
    public Reply RefPropApp() => Reply.View("fixtures/RefPropApp");

    [Get("/ref-forward-app")]
    public Reply RefForwardApp() => Reply.View("fixtures/RefForwardApp");

    [Get("/ref-component-app")]
    public Reply RefComponentApp() => Reply.View("fixtures/RefComponentApp");

    [Get("/ref-conditional-app")]
    public Reply RefConditionalApp() => Reply.View("fixtures/RefConditionalApp");

    [Get("/ref-list-app")]
    public Reply RefListApp() => Reply.View("fixtures/RefListApp");

    [Get("/ref-state-app")]
    public Reply RefStateApp() => Reply.View("fixtures/RefStateApp");

    [Get("/ref-mixed-app")]
    public Reply RefMixedApp() => Reply.View("fixtures/RefMixedApp");

    [Get("/ref-light-app")]
    public Reply RefLightApp() => Reply.View("fixtures/RefLightApp");

    [Get("/props-matrix-app")]
    public Reply PropsMatrixApp() => Reply.View("fixtures/PropsMatrixApp");

    [Get("/props-matrix-home")]
    public Reply PropsMatrixHome() => Reply.View("fixtures/PropsMatrixHome");

    [Get("/late-prop-app")]
    public Reply LatePropApp() =>
        Reply.View("fixtures/LatePropApp", new LatePropData("1.0.0"));

    [Get("/light-props-app")]
    public Reply LightPropsApp() => Reply.View("fixtures/LightPropsApp");

    [Get("/resume-app")]
    public Reply ResumeApp() => Reply.View("fixtures/ResumeApp");

    [Get("/whitespace-app")]
    public Reply WhitespaceApp() => Reply.View("fixtures/WhitespaceApp");

    [Get("/render-app")]
    public Reply RenderApp() => Reply.View("fixtures/RenderApp");

    [Get("/silo-app")]
    public Reply SiloApp() => Reply.View("fixtures/SiloApp");

    [Get("/silo-select-app")]
    public Reply SiloSelectApp() => Reply.View("fixtures/SiloSelectApp");

    [Get("/second-helper")]
    public Reply TitledNote() => Reply.View("fixtures/SecondHelper@TitledNote");

    [Get("/signal-app")]
    public Reply SignalApp() => Reply.View("fixtures/SignalApp");

    [Get("/ssr-cycle-app")]
    public Reply SsrCycleApp() => Reply.View("fixtures/SsrCycleApp");

    [Get("/ssr-mixed-app")]
    public Reply SsrMixedApp() => Reply.View("fixtures/SsrMixedApp");

    [Get("/ssr-client-parent")]
    public Reply SsrClientParent() => Reply.View("fixtures/SsrClientParent");

    [Get("/ssr-props-app-client-child")]
    public Reply SsrPropsAppClientChild() => Reply.View("fixtures/SsrPropsAppClientChild");

    [Get("/ssr-store-app")]
    public Reply SsrStoreApp() => Reply.View("fixtures/SsrStoreApp");

    [Get("/status-app")]
    public Reply StatusApp() => Reply.View("fixtures/StatusApp");

    [Get("/stepper-widget")]
    public Reply StepperWidget() => Reply.View("fixtures/StepperWidget");

    [Get("/store-app")]
    public Reply StoreApp() => Reply.View("fixtures/StoreApp");

    [Get("/style-app")]
    public Reply StyleApp() => Reply.View("fixtures/StyleApp");

    [Get("/svg-app")]
    public Reply SvgApp() => Reply.View("fixtures/SvgApp");

    [Get("/todo-app")]
    public Reply TodoApp() => Reply.View("fixtures/TodoApp");

    [Get("/two-components")]
    public Reply FirstWidget() => Reply.View("fixtures/TwoComponents@FirstWidget");

    [Get("/iso/ctx/:token")]
    public Reply IsoCtx() => Reply.View("fixtures/IsoContext");

    [Get("/iso/module/:token")]
    public Reply IsoModule() => Reply.View("fixtures/IsoModuleState");

    [Get("/attack/:p")]
    public Reply AttackProbe() => Reply.View("fixtures/AttackProbe");

    [Get("/pollution-probe")]
    public Reply PollutionProbe() => Reply.View("fixtures/PollutionProbe");

}
