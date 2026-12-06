package in.goserve.customer;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotEquals;

import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialProviderConfigurationException;
import androidx.credentials.exceptions.GetCredentialUnknownException;
import androidx.credentials.exceptions.GetCredentialUnsupportedException;
import androidx.credentials.exceptions.NoCredentialException;

import org.junit.Test;

/** Epic 1986, W6: the page hears the true cause of a Google sign-in that did not finish, so it can say the way out (rule 20). */
public class GoogleAnswerTest {
    @Test public void givenTheSheetIsClosedThenThePageHearsCancelled() {
        assertEquals("cancelled", GoogleAnswer.cause(new GetCredentialCancellationException("closed")));
    }

    @Test public void givenThePhoneHasNoGoogleAccountThenThePageHearsNoAccount() {
        assertEquals("noaccount", GoogleAnswer.cause(new NoCredentialException("none")));
    }

    @Test public void givenThePhoneHasNoPlayServicesThenThePageHearsNoServices() {
        assertEquals("noservices", GoogleAnswer.cause(new GetCredentialProviderConfigurationException("none")));
        assertEquals("noservices", GoogleAnswer.cause(new GetCredentialUnsupportedException("none")));
    }

    @Test public void givenAnyOtherFailureThenThePageHearsFailed() {
        assertEquals("failed", GoogleAnswer.cause(new GetCredentialUnknownException("x")));
    }

    @Test public void givenTwoAsksThenEachNonceIsNewAndTheHashIsSha256Hex() {
        String a = GoogleAnswer.nonce(), b = GoogleAnswer.nonce();
        assertNotEquals(a, b);
        assertEquals(-1, a.indexOf(' '));
        assertEquals("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", GoogleAnswer.sha256Hex("abc"));
    }

    @Test public void givenGooglesCredentialCannotBeReadThenThePageHearsFailedAndTheAppStaysOpen() {
        assertEquals("failed", GoogleAnswer.answer(() -> { throw new Exception("bad credential"); }, "raw"));
    }

    @Test public void givenATokenThenThePageHearsTheTokenAndTheRawNonce() {
        assertEquals("tok raw", GoogleAnswer.answer(() -> "tok", "raw"));
    }
}
