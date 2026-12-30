import io

path = 'app/src/cases.tsx'
src = io.open(path, encoding='utf-8').read()


def sub(old, new):
    global src
    if new in src:
        return
    assert old in src, 'missing: ' + old
    src = src.replace(old, new, 1)


sub("import { deviceToken, timeAgo, uploadNeighborPhoto, neighborPhotoUrl } from './supabaseLayer';",
    "import { deviceToken, runtime, timeAgo, uploadNeighborPhoto, neighborPhotoUrl } from './supabaseLayer';")
sub("export const nbList = () => nbRpc<NbList>('nb_list', {});",
    "export const nbList = () => nbRpc<NbList>('nb_list', { p_area: runtime.viewArea });")
sub("    nbRpc<{ comments: NbComment[] }>('nb_comments', { p_kind: kind, p_item_id: itemId });",
    "    nbRpc<{ comments: NbComment[] }>('nb_comments', { p_kind: kind, p_item_id: itemId, p_area: runtime.viewArea });")
sub("export const reviewVerified = () => nbRpc<ReviewVerified>('review_verified', {});",
    "export const reviewVerified = () => nbRpc<ReviewVerified>('review_verified', { p_area: runtime.viewArea });")

io.open(path, 'w', encoding='utf-8').write(src)
print('v84 wire ok')
