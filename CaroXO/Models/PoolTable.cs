using System.Text.Json;
using Jint;

namespace CaroXO.Models;

internal sealed class PoolTable
{
    private static readonly Lazy<string> Rules = new(() =>
    {
        using var source = typeof(PoolTable).Assembly.GetManifestResourceStream("CaroXO.PoolRules")!;
        using var reader = new StreamReader(source);
        return reader.ReadToEnd();
    });

    private readonly Engine _engine = new(options => options.TimeoutInterval(TimeSpan.FromSeconds(3)));

    public JsonElement State { get; private set; }

    public PoolTable(string variant)
    {
        _engine.Modules.Add("pool-rules", Rules.Value);
        _engine.SetValue("poolBridge", _engine.Modules.Import("pool-rules").Get("poolRoomMove"));
        State = JsonSerializer.Deserialize<JsonElement>(Apply("restart", JsonSerializer.Serialize(new { variant }), 0));
    }

    public bool Play(string type, JsonElement data, int seat)
    {
        var next = Apply(type, data.GetRawText(), seat);
        if (next.Length == 0) return false;
        State = JsonSerializer.Deserialize<JsonElement>(next);
        return true;
    }

    private string Apply(string type, string data, int seat) =>
        _engine.Invoke("poolBridge", State.ValueKind == JsonValueKind.Undefined ? "" : State.GetRawText(), type, data, seat).AsString();
}
