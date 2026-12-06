package in.goserve.customer;


import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.GetCredentialProviderConfigurationException;
import androidx.credentials.exceptions.GetCredentialUnsupportedException;
import androidx.credentials.exceptions.NoCredentialException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;

/**
 * Epic 1986, W6 (ADR-029): the rules of the Google sign-in answer, plain Java, tested on the Mac. The page hears "token nonce" on success, or one cause
 * word, so it can say what is true and the way out (rule 20): cancelled (the sheet was closed), noaccount (no Google account on this phone),
 * noservices (no Google Play services), failed (anything else).
 */
final class GoogleAnswer {
    private GoogleAnswer() {}

    static String cause(GetCredentialException e) {
        if (e instanceof GetCredentialCancellationException) return "cancelled";
        if (e instanceof NoCredentialException) return "noaccount";
        if (e instanceof GetCredentialProviderConfigurationException || e instanceof GetCredentialUnsupportedException) return "noservices";
        return "failed";
    }

    interface Token { String read() throws Exception; }

    /** Review of W6: Google's credential that cannot be read (GoogleIdTokenParsingException) answers "failed"; it never closes the app. */
    static String answer(Token token, String rawNonce) {
        try {
            return token.read() + " " + rawNonce;
        } catch (Exception e) {
            return "failed";
        }
    }

    /** A new raw nonce for every ask: 32 random bytes, URL-safe, no spaces. Google signs its SHA-256; the page gives the raw one to the auth server. */
    static String nonce() {
        byte[] b = new byte[32];
        new SecureRandom().nextBytes(b);
        StringBuilder s = new StringBuilder();
        for (byte x : b) s.append(String.format("%02x", x));   // hex, not android.util.Base64, so the Mac test runs without Android
        return s.toString();
    }

    static String sha256Hex(String raw) {
        try {
            StringBuilder s = new StringBuilder();
            for (byte x : MessageDigest.getInstance("SHA-256").digest(raw.getBytes(StandardCharsets.UTF_8))) s.append(String.format("%02x", x));
            return s.toString();
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);   // every Java has SHA-256
        }
    }
}
