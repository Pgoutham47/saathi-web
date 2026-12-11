/** Saathi's mark: a white S on the brand green, with room around it so phones can crop it to a circle. */
export function SaathiMark({ size }: { size: number }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#0b5f4b",
        color: "white",
        fontSize: size * 0.55,
        fontWeight: 700,
      }}
    >
      S
    </div>
  );
}
