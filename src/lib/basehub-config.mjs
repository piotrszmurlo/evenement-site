/**
 * @typedef {{ url?: string, team?: string, repo?: string, token?: string, ref?: string }} BasehubConfig
 */

/**
 * @param {Record<string, string | undefined>} env
 * @returns {BasehubConfig | undefined}
 */
export function basehubConfig(env) {
  const { BASEHUB_URL: url, BASEHUB_TEAM: team, BASEHUB_REPO: repo } = env;
  const { BASEHUB_TOKEN: token, BASEHUB_REF: ref } = env;

  if (!url && !(team && repo)) return undefined;

  const repository = url ? { url } : { team, repo };
  return { ...repository, ...(token && { token }), ...(ref && { ref }) };
}
