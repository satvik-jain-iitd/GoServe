package `in`.goserve.customer

import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import androidx.credentials.exceptions.GetCredentialProviderConfigurationException
import androidx.credentials.exceptions.GetCredentialUnsupportedException
import androidx.credentials.exceptions.NoCredentialException
import java.security.MessageDigest
import java.security.SecureRandom

/**
 * Epic 1986, W6 (ADR-029): the rules of the Google sign-in answer, tested on the Mac. The page hears "token nonce" on success, or one cause word:
 * cancelled (the sheet was closed), noaccount (no Google account on this phone), noservices (no Google Play services), failed (anything else).
 */
object GoogleAnswer {
    @JvmStatic fun cause(e: GetCredentialException?): String = when (e) {
        is GetCredentialCancellationException -> "cancelled"
        is NoCredentialException -> "noaccount"
        is GetCredentialProviderConfigurationException, is GetCredentialUnsupportedException -> "noservices"
        else -> "failed"
    }

    fun interface Token { @Throws(Exception::class) fun read(): String? }

    /** Google's credential that cannot be read answers "failed"; it never closes the app. */
    @JvmStatic fun answer(token: Token, rawNonce: String): String = try { "${token.read()} $rawNonce" } catch (e: Exception) { "failed" }

    private fun hex(b: ByteArray) = b.joinToString("") { String.format("%02x", it) }   // hex, not android.util.Base64, so the Mac test runs without Android

    /** A new raw nonce for every ask: 32 random bytes. Google signs its SHA-256; the page gives the raw one to the auth server. */
    @JvmStatic fun nonce(): String = hex(ByteArray(32).also { SecureRandom().nextBytes(it) })

    @JvmStatic fun sha256Hex(raw: String): String = hex(MessageDigest.getInstance("SHA-256").digest(raw.toByteArray(Charsets.UTF_8)))
}
