import { moveCard, putBackCard, removeCard, type Column } from "@/lib/kanban";

describe("moveCard", () => {
  const baseColumns: Column[] = [
    { id: "col-a", title: "A", cardIds: ["card-1", "card-2"] },
    { id: "col-b", title: "B", cardIds: ["card-3"] },
  ];

  it("reorders cards in the same column", () => {
    const result = moveCard(baseColumns, "card-2", "card-1");
    expect(result[0].cardIds).toEqual(["card-2", "card-1"]);
  });

  it("moves cards to another column", () => {
    const result = moveCard(baseColumns, "card-2", "card-3");
    expect(result[0].cardIds).toEqual(["card-1"]);
    expect(result[1].cardIds).toEqual(["card-2", "card-3"]);
  });

  it("drops cards to the end of a column", () => {
    const result = moveCard(baseColumns, "card-1", "col-b");
    expect(result[0].cardIds).toEqual(["card-2"]);
    expect(result[1].cardIds).toEqual(["card-3", "card-1"]);
  });

  it("moves a card to an empty column", () => {
    const columns = [...baseColumns, { id: "col-c", title: "C", cardIds: [] }];
    const result = moveCard(columns, "card-3", "col-c");
    expect(result[1].cardIds).toEqual([]);
    expect(result[2].cardIds).toEqual(["card-3"]);
  });
});

describe("removeCard and putBackCard", () => {
  const card = (id: string) => ({ id, title: id, details: "Text", dueDate: "2026-12-30" });
  const board = {
    columns: [
      { id: "col-a", title: "A", cardIds: ["card-1", "card-2", "card-3"] },
      { id: "col-b", title: "B", cardIds: [] },
    ],
    cards: { "card-1": card("card-1"), "card-2": card("card-2"), "card-3": card("card-3") },
  };

  it.each(["card-1", "card-2", "card-3"])("puts %s back exactly", (id) => {
    const { board: after, deleted } = removeCard(board, id);
    expect(after.cards[id]).toBeUndefined();
    expect(after.columns[0].cardIds).not.toContain(id);
    expect(putBackCard(after, deleted)).toEqual(board);
  });

  it("keeps what changed since", () => {
    const { board: after, deleted } = removeCard(board, "card-3");
    const changed = {
      columns: [
        { id: "col-a", title: "Other", cardIds: ["card-2"] },
        { id: "col-b", title: "B", cardIds: ["card-1"] },
      ],
      cards: { ...after.cards, "card-1": { ...card("card-1"), title: "Changed" } },
    };
    const result = putBackCard(changed, deleted);
    expect(result.columns[0]).toEqual({ id: "col-a", title: "Other", cardIds: ["card-2", "card-3"] });
    expect(result.columns[1].cardIds).toEqual(["card-1"]);
    expect(result.cards["card-1"].title).toBe("Changed");
  });
});
