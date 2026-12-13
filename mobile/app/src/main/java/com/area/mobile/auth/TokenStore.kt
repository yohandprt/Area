package com.area.mobile.auth

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import androidx.core.content.edit
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

data class Tokens(val access: String, val refresh: String)

interface TokenStore {
    fun read(): Tokens?
    fun save(tokens: Tokens)
    fun clear()
}

// Tokens chiffrés par une clé du Keystore
class EncryptedTokenStore(context: Context) : TokenStore {
    private val prefs = context.getSharedPreferences("session", Context.MODE_PRIVATE)

    @Synchronized
    override fun read(): Tokens? {
        val stored = prefs.getString(KEY_TOKENS, null) ?: return null
        return try {
            val bytes = Base64.decode(stored, Base64.NO_WRAP)
            val cipher = Cipher.getInstance(TRANSFORMATION)
            cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, bytes, 0, IV_SIZE))
            val (access, refresh) = String(cipher.doFinal(bytes, IV_SIZE, bytes.size - IV_SIZE)).split("\n")
            Tokens(access, refresh)
        } catch (_: Exception) {
            clear()
            null
        }
    }

    @Synchronized
    override fun save(tokens: Tokens) {
        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(Cipher.ENCRYPT_MODE, key())
        val encrypted = cipher.iv + cipher.doFinal("${tokens.access}\n${tokens.refresh}".toByteArray())
        prefs.edit(commit = true) { putString(KEY_TOKENS, Base64.encodeToString(encrypted, Base64.NO_WRAP)) }
    }

    @Synchronized
    override fun clear() {
        prefs.edit(commit = true) { remove(KEY_TOKENS) }
    }

    // Crée la clé AES une seule fois
    private fun key(): SecretKey {
        val keyStore = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
        (keyStore.getKey(KEY_ALIAS, null) as? SecretKey)?.let { return it }
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE)
        generator.init(
            KeyGenParameterSpec.Builder(KEY_ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build(),
        )
        return generator.generateKey()
    }

    private companion object {
        const val ANDROID_KEYSTORE = "AndroidKeyStore"
        const val KEY_ALIAS = "area_tokens"
        const val KEY_TOKENS = "tokens"
        const val TRANSFORMATION = "AES/GCM/NoPadding"
        const val IV_SIZE = 12
    }
}
