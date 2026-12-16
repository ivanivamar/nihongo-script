package app.nihongoscript;

import android.os.CancellationSignal;

import androidx.annotation.NonNull;
import androidx.credentials.ClearCredentialStateRequest;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.ClearCredentialException;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.NoCredentialException;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

import java.util.concurrent.Executor;
import java.util.concurrent.Executors;

/**
 * Google sign-in for the Android app. JS: src/lib/firebase.ts.
 *
 * Google's web sign-in popup can't run inside the app's WebView, so the app asks Android's
 * Credential Manager for a Google ID token and hands it to Firebase Auth in JavaScript
 * (signInWithCredential). The token is issued for the project's Web client ID, which the
 * google-services plugin turns into the string resource default_web_client_id; Google checks
 * the app by package name + signing-key SHA-1 (registered in Firebase), so no secret lives here.
 */
@CapacitorPlugin(name = "NihongoAuth")
public class NihongoAuthPlugin extends Plugin {

    private final Executor executor = Executors.newSingleThreadExecutor();

    /** → { idToken, email, name } */
    @PluginMethod
    public void signIn(PluginCall call) {
        String clientId = webClientId();
        if (clientId == null) {
            call.reject("Esta compilación no tiene google-services.json: el inicio con Google no está configurado.", "not_configured");
            return;
        }
        GetSignInWithGoogleOption option = new GetSignInWithGoogleOption.Builder(clientId).build();
        GetCredentialRequest request = new GetCredentialRequest.Builder().addCredentialOption(option).build();
        CredentialManager manager = CredentialManager.create(getContext());
        manager.getCredentialAsync(getActivity(), request, new CancellationSignal(), executor,
            new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                @Override
                public void onResult(GetCredentialResponse response) {
                    Credential credential = response.getCredential();
                    if (credential instanceof CustomCredential
                        && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())) {
                        try {
                            GoogleIdTokenCredential google = GoogleIdTokenCredential.createFrom(credential.getData());
                            JSObject out = new JSObject();
                            out.put("idToken", google.getIdToken());
                            out.put("email", google.getId());
                            out.put("name", google.getDisplayName());
                            call.resolve(out);
                        } catch (Exception e) {
                            call.reject("Google devolvió una respuesta que no se entiende.", "failed", e);
                        }
                    } else {
                        call.reject("Google no devolvió una cuenta.", "failed");
                    }
                }

                @Override
                public void onError(@NonNull GetCredentialException e) {
                    String detail = e.getClass().getSimpleName() + ": " + (e.getMessage() != null ? e.getMessage() : "");
                    // "[16] Account reauth failed" also arrives as a cancellation: Google rejected this build
                    // (the SHA-1 of its signing key isn't registered for app.nihongoscript in Firebase).
                    if (detail.contains("[16]") || detail.toLowerCase().contains("reauth")) call.reject(
                        "Google no reconoce esta compilación: falta la huella SHA-1 de la clave de firma en Firebase (" + detail + ")", "not_registered", e);
                    else if (e instanceof GetCredentialCancellationException) call.reject("Has cerrado la ventana de Google antes de terminar. (" + detail + ")", "cancelled", e);
                    else if (e instanceof NoCredentialException) call.reject("No hay ninguna cuenta de Google en este móvil. (" + detail + ")", "no_account", e);
                    else call.reject(describe(e) + " (" + detail + ")", "failed", e);
                }
            });
    }

    /** Forget the chosen account, so the next sign-in asks which one to use. */
    @PluginMethod
    public void signOut(PluginCall call) {
        CredentialManager.create(getContext()).clearCredentialStateAsync(new ClearCredentialStateRequest(), new CancellationSignal(), executor,
            new CredentialManagerCallback<Void, ClearCredentialException>() {
                @Override
                public void onResult(Void result) {
                    call.resolve();
                }

                @Override
                public void onError(@NonNull ClearCredentialException e) {
                    call.resolve(); // nothing to clear
                }
            });
    }

    private String webClientId() {
        int id = getContext().getResources().getIdentifier("default_web_client_id", "string", getContext().getPackageName());
        if (id == 0) return null;
        String value = getContext().getString(id);
        return value.isEmpty() ? null : value;
    }

    private static String describe(GetCredentialException e) {
        String msg = e.getMessage() != null ? e.getMessage() : "";
        // Usually the SHA-1 of the signing key isn't registered in Firebase for app.nihongoscript
        if (msg.contains("10") || msg.toLowerCase().contains("developer")) {
            return "El inicio con Google no reconoce esta compilación (huella SHA-1 en Firebase).";
        }
        return "No se pudo iniciar sesión con Google" + (msg.isEmpty() ? "." : ": " + msg);
    }
}
