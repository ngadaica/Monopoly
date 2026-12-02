namespace CaroXO;

public static class GameModuleAssets
{
    public static string RequestPath { get; } =
        "/game-assets/" + typeof(GameModuleAssets).Module.ModuleVersionId.ToString("N");
}
