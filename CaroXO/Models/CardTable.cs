using System.Security.Cryptography;
using System.Text.Json;
using Jint;

namespace CaroXO.Models;

internal sealed class CardTable
{
    private static readonly Lazy<Prepared<Acornima.Ast.Script>> Rules = new(() =>
    {
        using var source = typeof(CardTable).Assembly.GetManifestResourceStream("CaroXO.CardRules")!;
        using var reader = new StreamReader(source);
        return Engine.PrepareScript(reader.ReadToEnd());
    });

    private readonly string _variant;
    private readonly int _capacity;
    private readonly Engine _engine;
    private readonly JsonElement?[] _views;
    private JsonElement? _state;

    public CardTable(string variant, int capacity)
    {
        _variant = variant;
        _capacity = capacity;
        _views = new JsonElement?[capacity];
        _engine = new Engine(options => options.TimeoutInterval(TimeSpan.FromSeconds(1)));
        _engine.Execute(Rules.Value);
        _engine.SetValue("cardBridge", _engine.Evaluate("caroCardRules.bridge"));
    }

    public static int MaximumSeats(string game) => game switch
    {
        "tan" => 6,
        "tien-len-nam" or "tien-len-bac" or "phom" => 4,
        _ => 0
    };

    public void Deal()
    {
        int? first = null;
        if (_state is { } state && state.GetProperty("result") is { ValueKind: JsonValueKind.Object } result &&
            TryGetNumber(result.GetProperty("winner"), out var winner))
            first = winner;
        var deck = Enumerable.Range(0, 52).ToArray();
        for (var end = deck.Length - 1; end > 0; end--)
        {
            var index = RandomNumberGenerator.GetInt32(end + 1);
            (deck[end], deck[index]) = (deck[index], deck[end]);
        }
        _state = Read("new", _variant, _capacity, deck, first);
        Array.Clear(_views);
    }

    public bool Play(string action, JsonElement data, int seat)
    {
        if (_state is null || !data.TryGetProperty("cards", out var cards) ||
            cards.ValueKind != JsonValueKind.Array || cards.GetArrayLength() > 13)
            return false;
        int? target = null;
        if (data.TryGetProperty("target", out var choice) && choice.ValueKind != JsonValueKind.Null)
        {
            if (!TryGetNumber(choice, out var index) || index is < 0 or > 23) return false;
            target = index;
        }
        var changed = Read("play", _state, action, cards, target, seat);
        if (changed is null) return false;
        _state = changed;
        Array.Clear(_views);
        return true;
    }

    public JsonElement? View(int seat)
    {
        if (_state is null) return null;
        return _views[seat] ??= Read("view", _state, seat);
    }

    private JsonElement? Read(string operation, params object?[] args)
    {
        var raw = _engine.Invoke("cardBridge", operation, JsonSerializer.Serialize(args)).AsString();
        return raw.Length == 0 ? null : JsonSerializer.Deserialize<JsonElement>(raw);
    }

    private static bool TryGetNumber(JsonElement element, out int value)
    {
        value = 0;
        return element.ValueKind == JsonValueKind.Number && element.TryGetInt32(out value);
    }
}
