const query = new URLSearchParams(location.search)

if (query.get("embed") === "states" || (query.get("view") === "states" && (!query.has("embed") || query.get("embed") === "combined"))) {
  void import("./states")
} else {
  void import("./main")
}
