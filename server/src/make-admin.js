import { runRoleScript } from './roleScript.js'
import { makeAdmin } from './roles.js'

await runRoleScript(makeAdmin, (email) => `${email} is now an Admin. It applies on their next request.`)
