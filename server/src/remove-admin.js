import { runRoleScript } from './roleScript.js'
import { removeAdmin } from './roles.js'

await runRoleScript(removeAdmin, (email) => `${email} is no longer an Admin. It applies on their next request.`)
