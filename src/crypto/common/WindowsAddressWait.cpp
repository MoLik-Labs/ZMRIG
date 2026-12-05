/*
 * The statically linked libuv in xmrig-deps references the Windows 8
 * WaitOnAddress APIs. MinGW's x64 import libraries do not provide the API-set
 * import library for these functions, so resolve them from KernelBase at
 * runtime instead. Windows 8 and later provide both APIs.
 */
#define WINBASEAPI
#include <windows.h>

extern "C" BOOL WINAPI WaitOnAddress(volatile VOID *address,
                                      PVOID compareAddress,
                                      SIZE_T addressSize,
                                      DWORD milliseconds)
{
    using WaitOnAddressFn = BOOL (WINAPI *)(volatile VOID *, PVOID, SIZE_T, DWORD);
    static const auto waitOnAddress = reinterpret_cast<WaitOnAddressFn>(
        GetProcAddress(GetModuleHandleW(L"kernelbase.dll"), "WaitOnAddress"));

    if (waitOnAddress) {
        return waitOnAddress(address, compareAddress, addressSize, milliseconds);
    }

    SetLastError(ERROR_CALL_NOT_IMPLEMENTED);
    return FALSE;
}

extern "C" VOID WINAPI WakeByAddressSingle(PVOID address)
{
    using WakeByAddressSingleFn = VOID (WINAPI *)(PVOID);
    static const auto wakeByAddressSingle = reinterpret_cast<WakeByAddressSingleFn>(
        GetProcAddress(GetModuleHandleW(L"kernelbase.dll"), "WakeByAddressSingle"));

    if (wakeByAddressSingle) {
        wakeByAddressSingle(address);
    }
}
