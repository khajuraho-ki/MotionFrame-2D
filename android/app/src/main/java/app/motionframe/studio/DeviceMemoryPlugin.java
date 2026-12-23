package app.motionframe.studio;

import android.app.ActivityManager;
import android.content.Context;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "DeviceMemory")
public class DeviceMemoryPlugin extends Plugin {
    @PluginMethod
    public void getTotalRamGb(PluginCall call) {
        try {
            Context context = getContext();
            if (context == null) {
                call.reject("Device context is unavailable");
                return;
            }

            ActivityManager activityManager =
                (ActivityManager) context.getSystemService(Context.ACTIVITY_SERVICE);
            if (activityManager == null) {
                call.reject("Android memory service is unavailable");
                return;
            }

            ActivityManager.MemoryInfo memoryInfo = new ActivityManager.MemoryInfo();
            activityManager.getMemoryInfo(memoryInfo);
            if (memoryInfo.totalMem <= 0L) {
                call.reject("Android did not report total device RAM");
                return;
            }

            JSObject result = new JSObject();
            // Decimal GB, matching the 4.0 GB eligibility threshold in the UI.
            result.put("totalRamGb", memoryInfo.totalMem / 1_000_000_000.0);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Unable to read device RAM", error);
        }
    }
}
