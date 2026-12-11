import { catalogReadResponse } from "../../catalog-read-response";
import {
  catalogBrowseResponse,
  catalogPresentationResponse,
} from "../../catalog-runtime";

export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const response =
    params.get("view") === "browse"
      ? catalogBrowseResponse(params.get("q")?.trim() ?? "")
      : catalogPresentationResponse();
  return catalogReadResponse(request, response);
}
