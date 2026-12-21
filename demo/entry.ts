const query = new URLSearchParams(location.search)

if (query.get("view") === "states") {
  void import("./states")
} else {
  void import("./main")
}
