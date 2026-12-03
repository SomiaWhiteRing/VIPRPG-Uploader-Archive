import data from "@/data/archive.json";
import type { ArchiveData, Listing } from "@/lib/archive-types";
import { catalog, filesByGroup } from "@/lib/catalog";
import type { ListedFile } from "@/lib/files";

const snapshot = data as ArchiveData;
const meikaiFiles = filesByGroup.get("meikai_")!;
const listings = Object.fromEntries(Object.entries(snapshot.listings).filter(([, listing]) => listing.uploader !== "meikai_"));
const pageSize = 15;
const pageCount = Math.ceil(meikaiFiles.length / pageSize);
for (let page = 1; page <= pageCount; page++) {
  const listing: Listing = {
    uploader: "meikai_", page,
    ids: meikaiFiles.slice((page - 1) * pageSize, page * pageSize).map(file => file.id),
    pagination: Array.from({ length: pageCount }, (_, index) => ({ page: index + 1, kind: "page", active: index + 1 === page })),
  };
  if (page > 1) listing.pagination.unshift({ page: page - 1, kind: "previous", active: false });
  if (page < pageCount) listing.pagination.push({ page: page + 1, kind: "next", active: false });
  listings[`/meikai_/index/date/desc/${page}`] = listing;
  if (page === 1) listings["/meikai_"] = listing;
}
const meikai = snapshot.uploaders.meikai_;
const downloads = meikaiFiles.reduce((sum, file) => sum + Number(snapshot.files[`meikai_/${file.id}`]?.counter ?? 0), 0);
export const archive: ArchiveData = {
  ...snapshot, listings,
  uploaders: { ...snapshot.uploaders, meikai_: {
    ...meikai,
    information: meikai.information.map(field => {
      if (field.label === "ファイル") return { ...field, value: `${meikaiFiles.length} ファイル` };
      if (field.label === "ダウンロード") return { ...field, value: `${downloads} ダウンロード` };
      return field;
    }),
  } },
};
const tableFilesByKey = new Map<string, ListedFile>();
for (const file of catalog.files) {
  const key = `${file.uploader}/${file.id}`;
  const merged = { ...file, ...archive.files[key] };
  tableFilesByKey.set(key, {
    uploader: merged.uploader, id: merged.id, name: merged.name,
    listedSize: merged.listedSize, date: merged.date, size: merged.size, localState: merged.localState,
    displayName: merged.displayName, comment: merged.comment, listComment: merged.listComment,
    original: merged.original, counter: merged.counter,
  });
}
export const tableFilesByGroup = new Map([...filesByGroup].map(([slug, files]) => [slug, files.map(file => tableFilesByKey.get(`${slug}/${file.id}`)!)]));
export function getListingFiles(listing: Listing) {
  return listing.ids.map(id => tableFilesByKey.get(`${listing.uploader}/${id}`)!);
}
export function getListing(route: string) {
  return archive.listings[route] || (route.endsWith("/index/date/desc/1") ? archive.listings[route.replace(/\/index\/date\/desc\/1$/, "")] : undefined);
}
