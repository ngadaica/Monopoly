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
        var maximum = request.Game switch
        {
            "caro" or "co-vua" or "co-tuong" or "bi-a" => 2,
            "ca-ngua" or "ty-phu" or "ty-phu-roguelite" => 4,
            _ => CardTable.MaximumSeats(request.Game)
        };
        if (request.Count < 2 || request.Count > maximum)
            return BadRequest();
        if (request.PoolVariant is not null && (request.Game != "bi-a" || request.PoolVariant is not ("eight" or "nine")))
            return BadRequest();
        if (!RulesMatch(request.Game, request.PoolVariant)) return StatusCode(412);
        var member = _rooms.Create(request.Game, request.Count, request.PoolVariant);
        if (member is null) return StatusCode(503);
        return member;
    }

    [HttpPost("{code}/join")]
    public ActionResult<RoomMember> Join(string code, [FromQuery] string? game)
    {
        var room = _rooms.Find(code);
        if (room is null || (game is not null && room.Game != game)) return NotFound();
        if (!RulesMatch(room.Game, room.PoolVariant)) return StatusCode(412);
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
        if (!RulesMatch(room.Game, room.PoolVariant)) return StatusCode(412);
        if (request.Data.ValueKind != JsonValueKind.Object) return BadRequest();
        return StatusCode(room.Submit(MemberId(), request.Revision, request.Type, request.Data));
    }

    [HttpPost("{code}/stickers")]
    [RequestSizeLimit(256)]
    public IActionResult SubmitSticker(string code, StickerRequest request)
    {
        var room = _rooms.Find(code);
        if (room is null) return NotFound();
        if (!RulesMatch(room.Game, room.PoolVariant)) return StatusCode(412);
        return StatusCode(room.SubmitSticker(MemberId(), request.StickerId));
    }

    [HttpGet("{code}/moves")]
    public async Task<ActionResult<RoomUpdate>> Read(string code, int revision, int players, int? stickerRevision,
        long? chessWakeAt, CancellationToken cancellationToken)
    {
        var room = _rooms.Find(code);
        if (room is null) return NotFound();
        if (!RulesMatch(room.Game, room.PoolVariant)) return StatusCode(412);
        var result = await room.ReadAsync(MemberId(), revision, players, stickerRevision, chessWakeAt, cancellationToken);
        if (result is null) return StatusCode(403);
        return result;
    }

    private bool RulesMatch(string game, string? poolVariant) => game switch
    {
        "ty-phu" => Request.Headers["X-CaroXO-City-Rules"].ToString() is "11" or "12" or "13" or "14",
        "ty-phu-roguelite" => Request.Headers["X-CaroXO-City-Rules"] == "14",
        "ca-ngua" => Request.Headers["X-CaroXO-Horse-Rules"] == "3",
        "co-vua" => Request.Headers["X-CaroXO-Duel-Rules"] == "1" && Request.Headers["X-CaroXO-Chess-Clock"] == "2",
        "co-tuong" => Request.Headers["X-CaroXO-Duel-Rules"] == "1",
        "tien-len-nam" or "tien-len-bac" or "tan" or "phom" => Request.Headers["X-CaroXO-Card-Rules"] == "1",
        "bi-a" => Request.Headers["X-CaroXO-Pool-Rules"] == "2" ||
            (poolVariant != "nine" && Request.Headers["X-CaroXO-Pool-Rules"] == "1"),
        _ => true
    };

    private string? MemberId() =>
        Request.Headers.TryGetValue("X-CaroXO-Seat", out var token) && token.Count == 1 ? token[0] : null;

    public sealed record StickerRequest(string StickerId);
    public sealed record CreateRoom(string Game, int Count, string? PoolVariant = null);
    public sealed record MoveRequest(int Revision, string Type, JsonElement Data);
}
