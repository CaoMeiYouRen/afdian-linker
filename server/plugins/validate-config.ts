import { assertServerConfig } from '../utils/security'

export default defineNitroPlugin(() => {
    if (process.env.NODE_ENV === 'test') {
        return
    }
    try {
        assertServerConfig(process.env)
    } catch (error: any) {
        if (process.env.NODE_ENV === 'production') {
            throw error
        }
        console.error(error?.message || error)
    }
})
