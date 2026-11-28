using System.Text.Json;
using CaroXO.Models;
using Microsoft.AspNetCore.Mvc;

namespace CaroXO.Controllers;

[ApiController]
[Route("rooms")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class RoomsController : ControllerBase
{
    private readonly GameRooms _rooms;

    public RoomsController(GameRooms rooms) => _rooms = rooms;

    [HttpPost]
    public ActionResult<RoomMember> Create(CreateRoom request)
    {
        if (request.Game is not ("caro" or "ca-ngua" or "ty-phu") ||
            request.Count is < 2 or > 4 || (request.Game == "caro" && request.Count != 2))
            return BadRequest();
        if (!RulesMatch(request.Game)) return StatusCode(412);
        var member = _rooms.Create(request.Game, request.Count);
        if (member is null) return StatusCode(503);
        return member;
    }

    [HttpPost("{code}/join")]
    public ActionResult<RoomMember> Join(string code)
    {
        var room = _rooms.Find(code);
        if (room is null) return NotFound();
        if (!RulesMatch(room.Game)) return StatusCode(412);
        var member = room.Join();
        if (member is null) return Conflict();
        return member;
    }

    [HttpPost("{code}/moves")]
    [RequestSizeLimit(2048)]
    public IActionResult Submit(string code, MoveRequest request)
    {
        var room = _rooms.Find(code);
        if (room is null) return NotFound();
        if (!RulesMatch(room.Game)) return StatusCode(412);
        if (request.Data.ValueKind != JsonValueKind.Object) return BadRequest();
        return StatusCode(room.Submit(MemberId(), request.Revision, request.Type, request.Data));
    }

    [HttpPost("{code}/stickers")]
    [RequestSizeLimit(256)]
    public IActionResult SubmitSticker(string code, StickerRequest request)
    {
        var room = _rooms.Find(code);
        if (room is null || room.Game != "ty-phu") return NotFound();
        if (!RulesMatch(room.Game)) return StatusCode(412);
        return StatusCode(room.SubmitSticker(MemberId(), request.StickerId));
    }

    [HttpGet("{code}/moves")]
    public async Task<ActionResult<RoomUpdate>> Read(string code, int revision, int players, int? stickerRevision, CancellationToken cancellationToken)
    {
        var room = _rooms.Find(code);
        if (room is null) return NotFound();
        if (!RulesMatch(room.Game)) return StatusCode(412);
        var result = await room.ReadAsync(MemberId(), revision, players, stickerRevision, cancellationToken);
        if (result is null) return StatusCode(403);
        return result;
    }

    private bool RulesMatch(string game) => game switch
    {
        "ty-phu" => Request.Headers["X-CaroXO-City-Rules"] == "3",
        "ca-ngua" => Request.Headers["X-CaroXO-Horse-Rules"] == "3",
        _ => true
    };

    private string? MemberId() =>
        Request.Headers.TryGetValue("X-CaroXO-Seat", out var token) && token.Count == 1 ? token[0] : null;

    public sealed record StickerRequest(string StickerId);
    public sealed record CreateRoom(string Game, int Count);
    public sealed record MoveRequest(int Revision, string Type, JsonElement Data);
}
